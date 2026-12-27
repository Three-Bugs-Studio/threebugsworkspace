import { UserRole } from '@threebugs/types';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  organizationId?: string | null;
  workspaceId?: string | null;
  /** The studio demands two-factor login, and this person has not turned it on. */
  needsTwoFactor?: boolean;
}
