import { UserRole } from '@threebugs/types';

export interface AuthUserResponse {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string | null;
  organizationId?: string | null;
  workspaceId?: string | null;
  createdAt: Date;
}

/** What a session needs to know about its person. */
export type SessionUser = Omit<AuthUserResponse, 'role'> & { role: string; twoFactorEnabledAt?: Date | null };

/** A session, or proof of the first step when a code must follow. */
export type LoginResult = AuthTokenResult | { step: string };

export interface AuthTokenResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUserResponse;
}
