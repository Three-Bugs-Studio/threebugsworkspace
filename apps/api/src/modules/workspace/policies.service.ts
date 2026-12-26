import { Injectable } from '@nestjs/common';
import { StudioPoliciesDto } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { SavePoliciesDto } from './dto';

/** What the page shows. When the rule was saved stays inside. */
export const POLICIES = { sessionDays: true, emailDomains: true } as const;

/** The rules that an owner sets for the team. studio-rules.ts applies them. */
@Injectable()
export class PoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  async get(organizationId: string): Promise<StudioPoliciesDto> {
    const policies = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: POLICIES });
    return policies as StudioPoliciesDto;
  }

  async save(organizationId: string, { sessionDays, emailDomains }: SavePoliciesDto): Promise<StudioPoliciesDto> {
    const current = await this.get(organizationId);
    const policies = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        sessionDays,
        emailDomains,
        // Changing only the domains must not give everyone more time.
        ...(sessionDays !== current.sessionDays && { sessionDaysSince: sessionDays && new Date() }),
      },
      select: POLICIES,
    });
    return policies as StudioPoliciesDto;
  }
}
