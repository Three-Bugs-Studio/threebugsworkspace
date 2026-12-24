import { TenantContext } from '@threebugs/types';

/** The projects a user may see. Every query that a client can reach must go through this. */
export const visibleProjects = ({ organizationId, clientId }: TenantContext) => ({
  organizationId,
  ...(clientId && { clients: { some: { userId: clientId } } }),
});
