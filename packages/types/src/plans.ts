/** What a studio can pay for. The database stores the same names. */
export enum Plan {
  FREE = 'FREE',
  STARTER = 'STARTER',
  PRO = 'PRO',
  UNLIMITED = 'UNLIMITED',
}

export type PaidPlan = Exclude<Plan, Plan.FREE>;

/** What only some plans include. Everything else is part of every plan. */
export enum Extra {
  ANALYTICS = 'ANALYTICS',
  SLACK = 'SLACK',
  AUDIT_LOG = 'AUDIT_LOG',
  COMPANY_LOGIN = 'COMPANY_LOGIN',
}

export interface PlanDetails {
  name: string;
  /** In US dollars, per month, for the whole studio. The price at Paddle must be the same. */
  price: number;
  /** Projects that are not completed or archived. Empty: no limit. */
  maxProjects: number | null;
  extras: Extra[];
}

/** The only list of the plans. The API, the billing page and the homepage all read it. */
export const PLANS: Record<Plan, PlanDetails> = {
  [Plan.FREE]: { name: 'Free', price: 0, maxProjects: 3, extras: [] },
  [Plan.STARTER]: { name: 'Starter', price: 8, maxProjects: 10, extras: [Extra.ANALYTICS, Extra.SLACK] },
  [Plan.PRO]: { name: 'Pro', price: 16, maxProjects: 30, extras: [Extra.ANALYTICS, Extra.SLACK, Extra.AUDIT_LOG] },
  [Plan.UNLIMITED]: { name: 'Unlimited', price: 50, maxProjects: null, extras: Object.values(Extra) },
};

/** From the cheapest to the most expensive. */
export const ALL_PLANS = Object.values(Plan);
export const PAID_PLANS = ALL_PLANS.filter((plan): plan is PaidPlan => plan !== Plan.FREE);

/** How an extra is called on the website and in messages. */
export const EXTRA_NAMES: Record<Extra, string> = {
  [Extra.ANALYTICS]: 'Analytics',
  [Extra.SLACK]: 'Slack',
  [Extra.AUDIT_LOG]: 'Audit log',
  [Extra.COMPANY_LOGIN]: 'Company login',
};

/** The cheapest plan that includes the extra. */
export const planWith = (extra: Extra): Plan => ALL_PLANS.find((plan) => PLANS[plan].extras.includes(extra))!;
