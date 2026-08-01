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

export interface AuthTokenResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUserResponse;
}
