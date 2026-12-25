import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import Stripe from 'stripe';
import { BillingDto, BillingPreviewDto, InvoiceDto, JwtPayload, UserRole } from '@threebugs/types';
import { env } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';

const HOUR = 60 * 60 * 1000;
/** The studio has a subscription that Stripe still tries to collect money for. */
const RUNNING = ['active', 'trialing', 'past_due', 'unpaid', 'paused'];
const PAGE = `${env.FRONTEND_URL}/billing`;

const api = new URL(env.STRIPE_API_URL);
const createStripe = (key: string) =>
  new Stripe(key, {
    host: api.hostname,
    port: api.port || undefined,
    protocol: api.protocol === 'http:' ? 'http' : 'https',
    timeout: 20_000,
  });

/** A studio that never subscribed, or cancelled by choice, is not locked out. One that did not pay is. */
const isUnpaid = ({ status, cancellation_details }: Stripe.Subscription) =>
  status === 'unpaid' ||
  (status === 'canceled' &&
    ['payment_failed', 'payment_disputed'].includes(String(cancellation_details?.reason)));

@Injectable()
export class BillingService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(BillingService.name);
  private readonly client = env.STRIPE_SECRET_KEY ? createStripe(env.STRIPE_SECRET_KEY) : undefined;
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    if (!this.client) return;
    const check = () => this.reportSeats().catch((err) => this.logger.error(`Seat report failed: ${err.message}`));
    // Every hour, but each studio only once a day. A failed one is tried again an hour later.
    this.timer = setInterval(check, HOUR);
    void check();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async get(organizationId: string): Promise<BillingDto> {
    const [organization, seats, reports] = await Promise.all([
      this.getOrganization(organizationId),
      this.countSeats(organizationId),
      this.prisma.seatReport.findMany({ where: { organizationId }, orderBy: { day: 'desc' }, take: 30 }),
    ]);
    return {
      isEnabled: Boolean(this.client),
      status: organization.subscriptionStatus,
      isSuspended: Boolean(this.client) && organization.isSuspended,
      seats,
      reports: reports.map(({ day, seats }) => ({ day: day.toISOString().slice(0, 10), seats })),
    };
  }

  /** What Stripe would charge, so that the amounts are the same as in the checkout. */
  async preview(user: JwtPayload, coupon?: string): Promise<BillingPreviewDto> {
    const { id, stripeSubscriptionId, subscriptionStatus } = await this.getOrganization(user.organizationId!);
    const customer = await this.ensureCustomer(user);
    const discounts = coupon ? [{ promotion_code: await this.findCoupon(coupon) }] : undefined;
    const isRunning = stripeSubscriptionId && RUNNING.includes(subscriptionStatus ?? '');
    const invoice = await this.withCoupon(coupon, async () =>
      this.stripe.invoices.createPreview({
        customer,
        discounts,
        ...(isRunning
          ? { subscription: stripeSubscriptionId }
          : { subscription_details: { items: [{ price: env.STRIPE_PRICE_ID, quantity: await this.countSeats(id) }] } }),
      }),
    );
    const add = (rows: { amount: number }[] | null) => (rows ?? []).reduce((sum, { amount }) => sum + amount, 0);
    const discount = add(invoice.total_discount_amounts);
    if (coupon && discount === 0) {
      throw new BadRequestException('This code does not work for this plan');
    }
    const { currency, subtotal, total } = invoice;
    return { currency: currency.toUpperCase(), subtotal, discount, tax: add(invoice.total_taxes), total };
  }

  async checkout(user: JwtPayload, coupon?: string): Promise<{ url: string }> {
    const { id, subscriptionStatus } = await this.getOrganization(user.organizationId!);
    if (RUNNING.includes(subscriptionStatus ?? '')) {
      throw new ConflictException('The studio already has a subscription. Open the payment settings to change it.');
    }
    const customer = await this.ensureCustomer(user);
    const discounts = coupon ? [{ promotion_code: await this.findCoupon(coupon) }] : undefined;
    const session = await this.withCoupon(coupon, async () =>
      this.stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        line_items: [{ price: env.STRIPE_PRICE_ID, quantity: await this.countSeats(id) }],
        discounts,
        success_url: `${PAGE}?paid=1`,
        cancel_url: PAGE,
      }),
    );
    return { url: session.url! };
  }

  /** The page of Stripe to change the card, the plan or to cancel. */
  async portal(user: JwtPayload): Promise<{ url: string }> {
    const { stripeCustomerId } = await this.getOrganization(user.organizationId!);
    if (!stripeCustomerId) {
      throw new BadRequestException('The studio has no subscription yet');
    }
    const { url } = await this.stripe.billingPortal.sessions.create({ customer: stripeCustomerId, return_url: PAGE });
    return { url };
  }

  /** For a running subscription. Seats that are added later get the discount too. */
  async addCoupon(user: JwtPayload, coupon: string): Promise<void> {
    const { stripeSubscriptionId, subscriptionStatus } = await this.getOrganization(user.organizationId!);
    if (!stripeSubscriptionId || !RUNNING.includes(subscriptionStatus ?? '')) {
      throw new BadRequestException('The studio has no subscription yet');
    }
    await this.preview(user, coupon);
    const promotion_code = await this.findCoupon(coupon);
    await this.withCoupon(coupon, () =>
      this.stripe.subscriptions.update(stripeSubscriptionId, { discounts: [{ promotion_code }] }),
    );
  }

  async listInvoices(organizationId: string): Promise<InvoiceDto[]> {
    const { stripeCustomerId } = await this.getOrganization(organizationId);
    if (!stripeCustomerId) return [];
    // shortcut: the latest 100 invoices, add pages when a studio pays longer than eight years.
    const { data } = await this.stripe.invoices.list({ customer: stripeCustomerId, limit: 100 });
    return data
      .filter(({ status }) => status !== 'draft')
      .map((invoice) => ({
        id: invoice.id,
        number: invoice.number,
        createdAt: new Date(invoice.created * 1000).toISOString(),
        currency: invoice.currency.toUpperCase(),
        total: invoice.total,
        status: invoice.status,
        pdfUrl: invoice.invoice_pdf ?? null,
      }));
  }

  async receive(body: Buffer, signature: string): Promise<void> {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET!);
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      throw new BadRequestException('Wrong signature');
    }
    const { customer } = event.data.object as { customer?: string | { id: string } | null };
    if (/^(customer\.subscription|checkout\.session|invoice)\./.test(event.type) && customer) {
      await this.sync(typeof customer === 'string' ? customer : customer.id);
    }
  }

  /** Asks Stripe for the current state, because events can arrive late or in the wrong order. */
  private async sync(customer: string): Promise<void> {
    const { data } = await this.stripe.subscriptions.list({ customer, status: 'all', limit: 10 });
    // Newest first. One whose first payment never worked does not count as a subscription.
    const started = data.filter(({ status }) => status !== 'incomplete' && status !== 'incomplete_expired');
    const current = started.find(({ status }) => status !== 'canceled') ?? started[0];
    await this.prisma.organization.updateMany({
      where: { stripeCustomerId: customer },
      data: {
        stripeSubscriptionId: current?.id ?? null,
        subscriptionStatus: current?.status ?? null,
        isSuspended: current ? isUnpaid(current) : false,
      },
    });
  }

  /** Tells Stripe how many people are on the team. Stripe works out the part of the month. */
  private async reportSeats(): Promise<void> {
    const organizations = await this.prisma.organization.findMany({
      where: { stripeSubscriptionId: { not: null }, subscriptionStatus: { in: ['active', 'trialing', 'past_due'] } },
      select: { id: true, stripeSubscriptionId: true },
    });
    const day = new Date(new Date().toISOString().slice(0, 10));
    for (const { id: organizationId, stripeSubscriptionId } of organizations) {
      const seats = await this.countSeats(organizationId);
      // The report of a day exists once, so only one server sends it.
      const { count } = await this.prisma.seatReport.createMany({
        data: { organizationId, day, seats },
        skipDuplicates: true,
      });
      if (count === 0) continue;
      try {
        const { items } = await this.stripe.subscriptions.retrieve(stripeSubscriptionId!);
        const [item] = items.data;
        if (item.quantity !== seats) {
          await this.stripe.subscriptions.update(stripeSubscriptionId!, {
            items: [{ id: item.id, quantity: seats }],
            proration_behavior: 'create_prorations',
          });
        }
      } catch (err: any) {
        this.logger.error(`Seats of ${organizationId} were not sent, tried again in an hour: ${err.message}`);
        await this.prisma.seatReport.deleteMany({ where: { organizationId, day } });
      }
    }
  }

  private get stripe(): Stripe {
    if (!this.client) {
      throw new ServiceUnavailableException('Billing is not set up on this server');
    }
    return this.client;
  }

  private getOrganization(id: string) {
    return this.prisma.organization.findUniqueOrThrow({ where: { id } });
  }

  private countSeats(organizationId: string) {
    return this.prisma.user.count({ where: { organizationId, role: { not: UserRole.CLIENT } } });
  }

  private async ensureCustomer({ organizationId, email }: JwtPayload): Promise<string> {
    const { id, name, stripeCustomerId } = await this.getOrganization(organizationId!);
    if (stripeCustomerId) return stripeCustomerId;
    const customer = await this.stripe.customers.create(
      { name, email, metadata: { organizationId: id } },
      // Two clicks at the same time get the same customer.
      { idempotencyKey: `customer-${id}` },
    );
    await this.prisma.organization.update({ where: { id }, data: { stripeCustomerId: customer.id } });
    return customer.id;
  }

  private async findCoupon(code: string): Promise<string> {
    const { data } = await this.stripe.promotionCodes.list({ code: code.trim(), active: true, limit: 1 });
    if (!data[0]) {
      throw new BadRequestException('This code does not exist or is no longer valid');
    }
    return data[0].id;
  }

  /** Stripe also refuses codes that exist, such as one for new customers only. */
  private async withCoupon<T>(coupon: string | undefined, call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (err) {
      if (coupon && err instanceof Stripe.errors.StripeInvalidRequestError) {
        throw new BadRequestException(`This code cannot be used: ${err.message}`);
      }
      throw err;
    }
  }
}
