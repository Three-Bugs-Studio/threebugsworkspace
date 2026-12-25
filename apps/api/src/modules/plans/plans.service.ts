import { ForbiddenException, Injectable } from '@nestjs/common';
import { Extra, EXTRA_NAMES, Plan, PLANS, planWith } from '@threebugs/types';
import { env } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';

/** Knows what a studio may use. Knows nothing about payments: the billing module saves the plan. */
@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  /** The plan of a studio. A server without billing gives everything to everyone. */
  async getPlan(organizationId: string): Promise<Plan> {
    if (!env.PADDLE_API_KEY) return Plan.UNLIMITED;
    const { plan } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { plan: true },
    });
    return plan as Plan;
  }

  /** For work in the background, where nobody waits for an answer. */
  async hasExtra(organizationId: string, extra: Extra): Promise<boolean> {
    return PLANS[await this.getPlan(organizationId)].extras.includes(extra);
  }

  /** Refuses a request for something that the plan does not include. */
  async assertExtra(organizationId: string, extra: Extra): Promise<void> {
    if (await this.hasExtra(organizationId, extra)) return;
    throw new ForbiddenException(
      `${EXTRA_NAMES[extra]} is part of the ${PLANS[planWith(extra)].name} plan. An owner or admin can change the plan under Billing.`,
    );
  }

  /** Refuses one more open project when the plan is full. Studios above the limit keep what they have. */
  async assertRoomForProject(organizationId: string, openProjects: number): Promise<void> {
    // shortcut: two people in the same second can end up one over the limit, lock the studio if that ever matters.
    const { name, maxProjects } = PLANS[await this.getPlan(organizationId)];
    if (maxProjects === null || openProjects < maxProjects) return;
    throw new ForbiddenException(
      `The ${name} plan has room for ${maxProjects} projects at the same time. Complete or archive one, or ask an owner or admin for a bigger plan under Billing.`,
    );
  }
}
