import { ThreeBugsClient } from '@threebugs/sdk';

const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export const apiClient = new ThreeBugsClient({ baseUrl: apiUrl });

export const projectsApi = apiClient.projects;
