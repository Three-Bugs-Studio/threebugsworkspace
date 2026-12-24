import { UserRole } from '@threebugs/types';

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.OWNER]: 'Owner',
  [UserRole.ADMIN]: 'Admin',
  [UserRole.MEMBER]: 'Team member',
  [UserRole.CLIENT]: 'Client',
};
