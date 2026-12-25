import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Extra } from '@threebugs/types';
import { toTenant } from '../workspace/decorators/tenant.decorator';
import { PlansService } from './plans.service';
import { REQUIRES_EXTRA_KEY } from './requires-extra.decorator';

/** Checks the mark of @RequiresExtra. Runs after the roles, so a client never reads about plans. */
@Injectable()
export class PlanGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly plans: PlansService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const extra = this.reflector.getAllAndOverride<Extra | undefined>(REQUIRES_EXTRA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // Most endpoints have no mark, because every plan includes them.
    if (!extra) return true;
    const { organizationId } = toTenant(context.switchToHttp().getRequest().user);
    await this.plans.assertExtra(organizationId, extra);
    return true;
  }
}
