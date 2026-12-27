import { ConflictException, Injectable } from '@nestjs/common';
import { StudioPoliciesDto } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { SavePoliciesDto } from './dto';

/** What the page shows. When the rule was saved stays inside. */
export const POLICIES = { sessionDays: true, emailDomains: true, requireTwoFactor: true } as const;

/** The rules that an owner sets for the team. studio-rules.ts applies them. */
@Injectable()
export class PoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  async get(organizationId: string): Promise<StudioPoliciesDto> {
    const policies = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: POLICIES });
    return policies as StudioPoliciesDto;
  }

  async save(
    organizationId: string,
    userId: string,
    { sessionDays, emailDomains, requireTwoFactor }: SavePoliciesDto,
  ): Promise<StudioPoliciesDto> {
    const current = await this.get(organizationId);
    if (requireTwoFactor && !current.requireTwoFactor) await this.assertHasTwoFactor(userId);
    const policies = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        sessionDays,
        emailDomains,
        requireTwoFactor,
        // Changing only the domains must not give everyone more time.
        ...(sessionDays !== current.sessionDays && { sessionDaysSince: sessionDays && new Date() }),
      },
      select: POLICIES,
    });
    return policies as StudioPoliciesDto;
  }

  /** Whoever sets the rule must know how it works, and must not lock themselves out. */
  private async assertHasTwoFactor(userId: string): Promise<void> {
    const { twoFactorEnabledAt } = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!twoFactorEnabledAt) {
      throw new ConflictException('Turn on two-factor login for your own account first');
    }
  }
}
