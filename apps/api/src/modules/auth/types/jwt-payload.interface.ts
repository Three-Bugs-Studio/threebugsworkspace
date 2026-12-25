import { UserRole } from '@threebugs/types';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  organizationId?: string | null;
  workspaceId?: string | null;
  /** Added on each request, not part of the token. */
  isSuspended?: boolean;
}
