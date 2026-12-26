import { BadRequestException, ConflictException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { BillingDto, BillingPreviewDto, JwtPayload, PaidPlan, Plan, PlanChoice, PLANS } from '@threebugs/types';
import { env } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';
import { PlansService } from '../plans';
import { ProjectsService } from '../projects/application/projects.service';
import { CouponsService } from './coupons.service';
import { CustomersService } from './customers.service';
import { PaddleClient, PaddleRefusal } from './paddle.client';
import { Subscription, SubscriptionPreview, Totals, Transaction } from './paddle.types';
import { itemsFor } from './plan-prices';
import { isRunning, SubscriptionStateService } from './subscription-state.service';

/** Numbers instead of Paddle's texts. */
const toAmounts = (currency: string, { subtotal, discount, tax, total }: Totals): BillingPreviewDto => ({
  currency,
  subtotal: Number(subtotal),
  discount: Number(discount),
  tax: Number(tax),
  total: Number(total),
});

/** The body to move a subscription to another plan. */
const changeTo = (plan: PaidPlan, current: Plan) => ({
  items: itemsFor(plan),
  // More is paid right away. Less counts towards the next invoice.
  proration_billing_mode:
    PLANS[plan].price > PLANS[current].price ? 'prorated_immediately' : 'prorated_next_billing_period',
});

/** While a payment is missing, Paddle allows no changes. */
const assertPaid = (status: string | null) => {
  if (status === 'past_due') {
    throw new ConflictException('The last payment failed. Fix it under Payment settings first.');
  }
};

/** Starts and changes the subscription of a studio. */
@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paddle: PaddleClient,
    private readonly coupons: CouponsService,
    private readonly customers: CustomersService,
    private readonly state: SubscriptionStateService,
    private readonly plans: PlansService,
    private readonly projects: ProjectsService,
  ) {}

  /** What the billing page shows first. */
  async get(organizationId: string): Promise<BillingDto> {
    const [{ subscriptionStatus }, plan, openProjects] = await Promise.all([
      this.getOrganization(organizationId),
      this.plans.getPlan(organizationId),
      this.projects.countOpen(organizationId),
    ]);
    return { isEnabled: this.paddle.isEnabled, plan, status: subscriptionStatus, openProjects };
  }

  /** What Paddle would charge, so that the amounts are the same as in the checkout. Only there it knows the tax. */
  async preview(user: JwtPayload, { plan, coupon }: PlanChoice): Promise<BillingPreviewDto> {
    const organization = await this.getOrganization(user.organizationId!);
    const current = organization.plan as Plan;
    const subscriptionId = isRunning(organization.subscriptionStatus) && organization.paddleSubscriptionId;

    let amounts: BillingPreviewDto;
    if (!subscriptionId) {
      amounts = await this.previewStart(plan, coupon);
    } else if (plan === current) {
      amounts = await this.previewNextInvoice(subscriptionId, coupon);
    } else if (coupon) {
      throw new BadRequestException('Change the plan first, then use the code');
    } else {
      assertPaid(organization.subscriptionStatus);
      amounts = await this.previewChange(subscriptionId, plan, current);
    }
    if (coupon && amounts.discount === 0) {
      throw new BadRequestException('This code does not work for this plan');
    }
    return amounts;
  }

  /** Answers with our own payment page, where Paddle opens its checkout. */
  async checkout(user: JwtPayload, { plan, coupon }: PlanChoice): Promise<{ url: string }> {
    const { subscriptionStatus } = await this.getOrganization(user.organizationId!);
    if (isRunning(subscriptionStatus)) {
      throw new ConflictException('The studio already has a subscription. Change its plan instead.');
    }
    const customer_id = await this.customers.ensure(user);
    const discount_id = coupon && (await this.coupons.find(coupon));
    const transaction = await this.coupons.explain(coupon, () =>
      this.paddle.request<Transaction>('POST', '/transactions', { items: itemsFor(plan), customer_id, discount_id }),
    );
    // The name that Paddle looks for in the address. Its own link would open the address saved at Paddle.
    return { url: `${env.FRONTEND_URL}/pay?_ptxn=${transaction.id}` };
  }

  /** Moves a running subscription to another plan, which counts from now on. */
  async changePlan(user: JwtPayload, plan: PaidPlan): Promise<void> {
    const { plan: current, paddleCustomerId, subscriptionId } = await this.getRunning(user.organizationId!);
    if (plan === current) {
      throw new ConflictException(`The studio already has the ${PLANS[plan].name} plan`);
    }
    await this.explainRefusal(() =>
      this.paddle.request('PATCH', `/subscriptions/${subscriptionId}`, changeTo(plan, current)),
    );
    // Paddle also sends a message, but the page should show the new plan right away.
    await this.state.sync(paddleCustomerId!);
  }

  /** For a studio that is about to be deleted. Asks Paddle what there is, because the saved state can be old. */
  async cancelForGood(organizationId: string): Promise<void> {
    const { paddleCustomerId } = await this.getOrganization(organizationId);
    if (!paddleCustomerId) return;
    try {
      const query = new URLSearchParams({ customer_id: paddleCustomerId });
      const subscriptions = await this.paddle.request<Subscription[]>('GET', `/subscriptions?${query}`);
      for (const { id } of subscriptions.filter(({ status }) => status !== 'canceled')) {
        await this.paddle.request('POST', `/subscriptions/${id}/cancel`, { effective_from: 'immediately' });
      }
      await this.customers.release(paddleCustomerId);
    } catch (err: any) {
      this.logger.error(`Could not cancel the subscription of studio ${organizationId}: ${err.message}`);
      throw new ServiceUnavailableException(
        'The subscription could not be cancelled, so nothing was deleted. Please try again.',
      );
    }
  }

  /** For a running subscription. It counts from the next invoice on. */
  async addCoupon(user: JwtPayload, coupon: string): Promise<void> {
    const { plan, subscriptionId } = await this.getRunning(user.organizationId!);
    // Refuses a code that changes nothing.
    await this.preview(user, { plan: plan as PaidPlan, coupon });
    const id = await this.coupons.find(coupon);
    await this.coupons.explain(coupon, () =>
      this.paddle.request('PATCH', `/subscriptions/${subscriptionId}`, {
        discount: { id, effective_from: 'next_billing_period' },
      }),
    );
  }

  /** The first payment of a studio without a subscription. */
  private async previewStart(plan: PaidPlan, coupon?: string): Promise<BillingPreviewDto> {
    const discount_id = coupon && (await this.coupons.find(coupon));
    const { currency_code, details } = await this.coupons.explain(coupon, () =>
      this.paddle.request<Transaction>('POST', '/transactions/preview', { items: itemsFor(plan), discount_id }),
    );
    return toAmounts(currency_code, details.totals);
  }

  /** The next payment when the plan stays the same. */
  private async previewNextInvoice(subscriptionId: string, coupon?: string): Promise<BillingPreviewDto> {
    const path = `/subscriptions/${subscriptionId}`;
    const id = coupon && (await this.coupons.find(coupon));
    const { currency_code, next_transaction } = await this.coupons.explain(coupon, () =>
      id
        ? this.paddle.request<SubscriptionPreview>('PATCH', `${path}/preview`, {
            discount: { id, effective_from: 'next_billing_period' },
          })
        : this.paddle.request<SubscriptionPreview>('GET', `${path}?include=next_transaction`),
    );
    if (!next_transaction) throw new BadRequestException('The subscription ends soon, so there is no next invoice');
    return toAmounts(currency_code, next_transaction.details.totals);
  }

  /** What a change costs now, and the invoice after it. */
  private async previewChange(subscriptionId: string, plan: PaidPlan, current: Plan): Promise<BillingPreviewDto> {
    const { currency_code, next_transaction, update_summary } = await this.explainRefusal(() =>
      this.paddle.request<SubscriptionPreview>(
        'PATCH',
        `/subscriptions/${subscriptionId}/preview`,
        changeTo(plan, current),
      ),
    );
    if (!next_transaction) throw new BadRequestException('The subscription ends soon, so the plan cannot change');
    const result = update_summary?.result;
    return {
      ...toAmounts(currency_code, next_transaction.details.totals),
      change: result && { isCharge: result.action === 'charge', amount: Math.abs(Number(result.amount)) },
    };
  }

  /** The subscription to change. */
  private async getRunning(organizationId: string) {
    const { plan, subscriptionStatus, paddleSubscriptionId, paddleCustomerId } =
      await this.getOrganization(organizationId);
    if (!paddleSubscriptionId || !isRunning(subscriptionStatus)) {
      throw new BadRequestException('The studio has no subscription yet');
    }
    assertPaid(subscriptionStatus);
    return { plan: plan as Plan, subscriptionId: paddleSubscriptionId, paddleCustomerId };
  }

  /** Such as a declined card, or a subscription that is about to end. */
  private async explainRefusal<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (err) {
      if (err instanceof PaddleRefusal) throw new BadRequestException(`Paddle refused the change: ${err.message}`);
      throw err;
    }
  }

  private getOrganization(id: string) {
    return this.prisma.organization.findUniqueOrThrow({ where: { id } });
  }
}
