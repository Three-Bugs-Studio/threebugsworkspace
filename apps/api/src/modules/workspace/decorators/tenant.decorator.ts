import { createParamDecorator, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { JwtPayload, TenantContext } from '@threebugs/types';

/**
 * The organization of the logged-in user. Never read it from the request itself.
 * shortcut: it comes from the access token, so a changed role or organization applies after at most 15 minutes.
 * Look the user up here if that is too slow.
 */
export const Tenant = createParamDecorator((_data: unknown, ctx: ExecutionContext): TenantContext => {
  const { user } = ctx.switchToHttp().getRequest<{ user?: JwtPayload }>();
  if (!user?.organizationId) {
    throw new ForbiddenException('You are not a member of an organization');
  }
  return { organizationId: user.organizationId, workspaceId: user.workspaceId };
});
