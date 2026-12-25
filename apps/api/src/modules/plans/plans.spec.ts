import { Extra, Plan, PLANS, planWith } from '@threebugs/types';
import { env } from '../../core/env';
import { PlansService } from './plans.service';

/** A studio with this plan, without a database. */
const serviceFor = (plan: Plan) =>
  new PlansService({ organization: { findUniqueOrThrow: async () => ({ plan }) } } as never);

describe('plans', () => {
  // Billing is on, unless a test switches it off.
  beforeEach(() => (env.PADDLE_API_KEY = 'key'));
  afterAll(() => (env.PADDLE_API_KEY = undefined));

  it('gives every plan what the homepage promises', () => {
    expect(Object.values(PLANS).map(({ price, maxProjects }) => [price, maxProjects])).toEqual([
      [0, 3],
      [8, 10],
      [16, 30],
      [50, null],
    ]);
    expect(Object.values(Extra).map(planWith)).toEqual([Plan.STARTER, Plan.STARTER, Plan.PRO, Plan.UNLIMITED]);
  });

  it('refuses an extra one plan below', async () => {
    await expect(serviceFor(Plan.PRO).assertExtra('studio', Extra.AUDIT_LOG)).resolves.toBeUndefined();
    await expect(serviceFor(Plan.STARTER).assertExtra('studio', Extra.AUDIT_LOG)).rejects.toThrow('part of the Pro plan');
  });

  it('has room up to the limit, and always on the biggest plan', async () => {
    await expect(serviceFor(Plan.FREE).assertRoomForProject('studio', 2)).resolves.toBeUndefined();
    await expect(serviceFor(Plan.FREE).assertRoomForProject('studio', 3)).rejects.toThrow('room for 3 projects');
    await expect(serviceFor(Plan.UNLIMITED).assertRoomForProject('studio', 500)).resolves.toBeUndefined();
  });

  it('gives everything when the server has no billing', async () => {
    env.PADDLE_API_KEY = undefined;
    await expect(serviceFor(Plan.FREE).getPlan('studio')).resolves.toBe(Plan.UNLIMITED);
  });
});
