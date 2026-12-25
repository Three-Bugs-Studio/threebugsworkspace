import { PAID_PLANS, PaidPlan, Plan } from '@threebugs/types';
import { env } from '../../core/env';

/** Paddle names each price with an id, which is different in the test system and the live one. */
const PRICES: Record<PaidPlan, string | undefined> = {
  [Plan.STARTER]: env.PADDLE_PRICE_STARTER,
  [Plan.PRO]: env.PADDLE_PRICE_PRO,
  [Plan.UNLIMITED]: env.PADDLE_PRICE_UNLIMITED,
};

/** What a studio buys: always one, because the price is for the whole studio. */
export const itemsFor = (plan: PaidPlan) => [{ price_id: PRICES[plan], quantity: 1 }];

/** Empty for a price that is not in our settings. */
export const planOfPrice = (priceId?: string) => PAID_PLANS.find((plan) => priceId && PRICES[plan] === priceId);
