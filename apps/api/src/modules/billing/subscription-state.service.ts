import { createHmac, timingSafeEqual } from 'crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Plan } from '@threebugs/types';
import { env } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditService } from '../audit';
import { PaddleClient } from './paddle.client';
import { Subscription } from './paddle.types';
import { planOfPrice } from './plan-prices';

/** Paddle collects money for these. While it tries a failed payment again, the studio keeps its plan. */
const RUNNING = ['active', 'trialing', 'past_due'];

export const isRunning = (status: string | null) => RUNNING.includes(status ?? '');

/** Keeps the saved plan of a studio the same as its subscription at Paddle. */
@Injectable()
export class SubscriptionStateService {
  private readonly logger = new Logger(SubscriptionStateService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paddle: PaddleClient,
    private readonly audit: AuditService,
  ) {}

  /** A message from Paddle. The signature proves that nobody else sent it. */
  async receive(body: Buffer, signature: string): Promise<void> {
    const [, time, hash] = /^ts=(\d+);h1=([\da-f]{64})(?:;|$)/.exec(signature) ?? [];
    // An old message does no harm, because sync asks for the current state. So the time is not checked.
    const expected = createHmac('sha256', env.PADDLE_WEBHOOK_SECRET ?? '').update(`${time}:`).update(body).digest();
    if (!this.paddle.isEnabled || !hash || !timingSafeEqual(Buffer.from(hash, 'hex'), expected)) {
      throw new BadRequestException('Wrong signature');
    }
    const { event_type, data } = JSON.parse(body.toString());
    if (String(event_type).startsWith('subscription.') && data.customer_id) await this.sync(data.customer_id);
  }

  /** Asks Paddle for the current state, because messages can arrive late or in the wrong order. */
  async sync(customerId: string): Promise<void> {
    const query = new URLSearchParams({ customer_id: customerId, order_by: 'id[DESC]' });
    const subscriptions = await this.paddle.request<Subscription[]>('GET', `/subscriptions?${query}`);
    // Newest first. One that runs counts before one that ended.
    const current = subscriptions.find(({ status }) => isRunning(status)) ?? subscriptions[0];
    const plan = this.planOf(current);
    await this.changePlan(customerId, plan);
    await this.prisma.organization.updateMany({
      where: { paddleCustomerId: customerId },
      data: {
        paddleSubscriptionId: current?.id ?? null,
        subscriptionStatus: current?.status ?? null,
        plan,
      },
    });
  }

  /** Paddle sends several messages at once. Only the one that really changes the plan writes to the log. */
  private async changePlan(paddleCustomerId: string, to?: Plan): Promise<void> {
    const studio = await this.prisma.organization.findUnique({ where: { paddleCustomerId } });
    if (!studio || !to || studio.plan === to) return;
    const { count } = await this.prisma.organization.updateMany({
      where: { id: studio.id, plan: studio.plan },
      data: { plan: to },
    });
    if (count > 0) await this.audit.recordSystem(studio.id, 'changePlan', '/billing', { plan: { from: studio.plan, to } });
  }

  /** The plan to save. Undefined leaves the saved one as it is. */
  private planOf(subscription?: Subscription): Plan | undefined {
    if (!subscription || !isRunning(subscription.status)) return Plan.FREE;
    const priceId = subscription.items[0]?.price.id;
    const plan = planOfPrice(priceId);
    // A studio that pays must not lose anything because of a wrong setting on our side.
    if (!plan) this.logger.error(`Subscription ${subscription.id} has the unknown price ${priceId}`);
    return plan;
  }
}
