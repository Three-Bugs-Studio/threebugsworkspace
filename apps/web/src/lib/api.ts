import { ThreeBugsClient } from '@threebugs/sdk';

export const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export const api = new ThreeBugsClient({ baseUrl: apiUrl });
