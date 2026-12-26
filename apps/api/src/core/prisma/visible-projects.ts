import { ProjectStatus, TenantContext } from '@threebugs/types';

/** Projects that are not finished. Work in the others is not late and needs nobody. */
export const RUNNING_PROJECTS = { status: { notIn: [ProjectStatus.COMPLETED, ProjectStatus.ARCHIVED] } };

/** The projects a user may see. Every query that a client can reach must go through this. */
export const visibleProjects = ({ organizationId, clientId }: TenantContext) => ({
  organizationId,
  ...(clientId && { clients: { some: { userId: clientId } } }),
});

/** The same for tickets: clients see only their own. */
export const visibleTickets = ({ organizationId, clientId }: TenantContext) => ({
  organizationId,
  ...(clientId && { authorId: clientId }),
});

/** The same for tasks: clients do not see internal ones. */
export const visibleTasks = (tenant: TenantContext) => ({
  project: visibleProjects(tenant),
  ...(tenant.clientId && { isInternal: false }),
});
