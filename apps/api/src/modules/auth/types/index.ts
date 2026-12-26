export * from './jwt-payload.interface';
export * from './auth-response.interface';

/** What Google or GitHub say about a person. */
export interface ProviderProfile {
  provider: string;
  providerId: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}
