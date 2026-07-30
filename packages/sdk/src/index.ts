import { CreateProjectInput, PaginatedResponse, ProjectDto, UpdateProjectInput } from '@threebugs/types';

export class ThreeBugsClient {
  private readonly baseUrl: string;
  private token?: string;

  constructor(config: { baseUrl: string; token?: string }) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.token = config.token;
  }

  public setToken(token: string) {
    this.token = token;
  }

  private async fetcher<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}/api/v1${path}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'HTTP Request Failed' }));
      throw new Error(errorData.message || `Error ${response.status}`);
    }

    return response.json();
  }

  public projects = {
    list: (params?: { page?: number; limit?: number; search?: string }) => {
      const query = new URLSearchParams();
      if (params?.page) query.append('page', params.page.toString());
      if (params?.limit) query.append('limit', params.limit.toString());
      if (params?.search) query.append('search', params.search);
      return this.fetcher<PaginatedResponse<ProjectDto>>(`/projects?${query.toString()}`);
    },
    getById: (id: string) => this.fetcher<ProjectDto>(`/projects/${id}`),
    create: (data: CreateProjectInput) =>
      this.fetcher<ProjectDto>('/projects', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: UpdateProjectInput) =>
      this.fetcher<ProjectDto>(`/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (id: string) => this.fetcher<{ success: boolean }>(`/projects/${id}`, { method: 'DELETE' }),
  };
}
