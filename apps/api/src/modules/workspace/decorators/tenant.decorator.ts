import { createParamDecorator, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { JwtPayload, TenantContext, UserRole } from '@threebugs/types';

/**
 * The organization of the logged-in user. Never read it from the request itself.
 */
export const Tenant = createParamDecorator((_data: unknown, ctx: ExecutionContext): TenantContext => {
  return toTenant(ctx.switchToHttp().getRequest<{ user?: JwtPayload }>().user);
});

export function toTenant(user?: JwtPayload): TenantContext {
  if (!user?.organizationId) {
    throw new ForbiddenException('You are not a member of an organization');
  }
  return {
    organizationId: user.organizationId,
    workspaceId: user.workspaceId,
    clientId: user.role === UserRole.CLIENT ? user.sub : undefined,
  };
}
