import type {
  AuditLogFilter,
  AuditLogPageDto,
  AuthUserResponse,
  CreateInvitationInput,
  CreateProjectInput,
  CreateTaskInput,
  InvitationPreviewDto,
  LabelDto,
  MoveTaskInput,
  NotificationPageDto,
  OrganizationInvitationDto,
  OrganizationMemberDto,
  OrganizationSettingsDto,
  PaginatedResponse,
  ProfileDto,
  ProjectDto,
  ProjectPersonDto,
  TaskActivityDto,
  TaskCommentDto,
  TaskDto,
  UpdateProfileInput,
  UpdateProjectInput,
  UpdateTaskInput,
  UpdateMemberInput,
} from '@threebugs/types';

export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const toQuery = (params: object) =>
  new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();

export class ThreeBugsClient {
  private readonly baseUrl: string;
  private token?: string;
  private refreshing?: Promise<unknown>;

  constructor(config: { baseUrl: string; token?: string }) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.token = config.token;
  }

  public setToken(token: string) {
    this.token = token;
  }

  private async send(path: string, method: string, body?: unknown): Promise<Response> {
    try {
      return await fetch(`${this.baseUrl}/api/v1${path}`, {
        method,
        // The session lives in HttpOnly cookies, which browsers leave out of cross-origin calls by default.
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(this.token && { Authorization: `Bearer ${this.token}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
    }
  }

  private async request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    let response = await this.send(path, method, body);

    if (response.status === 401 && path !== '/auth/login') {
      // A refresh token works once, so requests that fail together share one refresh.
      // shortcut: two tabs refreshing in the same instant can log one out, use navigator.locks if that happens.
      this.refreshing ??= this.send('/auth/refresh', 'POST', {}).finally(() => {
        this.refreshing = undefined;
      });
      await this.refreshing;
      response = await this.send(path, method, body);
    }

    if (!response.ok) {
      const { message } = await response.json().catch(() => ({ message: undefined }));
      throw new ApiError(
        [message].flat().filter(Boolean).join('. ') || `Something went wrong (error ${response.status})`,
        response.status,
      );
    }

    return response.status === 204 ? (undefined as T) : response.json();
  }

  public auth = {
    register: (data: { name: string; email: string; password: string }) =>
      this.request<{ user: AuthUserResponse }>('/auth/register', 'POST', data),
    login: (data: { email: string; password: string }) =>
      this.request<{ user: AuthUserResponse }>('/auth/login', 'POST', data),
    logout: () => this.request<{ message: string }>('/auth/logout', 'POST'),
    me: () => this.request<ProfileDto>('/auth/me'),
    updateMe: (data: UpdateProfileInput) => this.request<ProfileDto>('/auth/me', 'PATCH', data),
    /** Sends a link to the new address. The address changes when it is opened. */
    changeEmail: (data: { email: string; password?: string }) => this.request<void>('/auth/me/email', 'POST', data),
    confirmEmail: (token: string) =>
      this.request<{ user: AuthUserResponse }>('/auth/confirm-email', 'POST', { token }),
    forgotPassword: (email: string) => this.request<void>('/auth/forgot-password', 'POST', { email }),
    resetPassword: (data: { token: string; password: string }) =>
      this.request<{ user: AuthUserResponse }>('/auth/reset-password', 'POST', data),
  };

  public organization = {
    updateSettings: (data: Partial<OrganizationSettingsDto>) =>
      this.request<OrganizationSettingsDto>('/organizations/settings', 'PATCH', data),
  };

  public members = {
    list: () => this.request<OrganizationMemberDto[]>('/organizations/members'),
    update: (id: string, data: UpdateMemberInput) =>
      this.request<void>(`/organizations/members/${id}`, 'PATCH', data),
    remove: (id: string) => this.request<void>(`/organizations/members/${id}`, 'DELETE'),
  };

  public invitations = {
    list: () => this.request<OrganizationInvitationDto[]>('/organizations/invitations'),
    create: (data: CreateInvitationInput) =>
      this.request<OrganizationInvitationDto>('/organizations/invitations', 'POST', data),
    revoke: (id: string) =>
      this.request<OrganizationInvitationDto>(`/organizations/invitations/${id}`, 'DELETE'),
    preview: (token: string) =>
      this.request<InvitationPreviewDto>('/organizations/invitations/preview', 'POST', { token }),
    /** Creates the account of the invited person. */
    accept: (data: { token: string; name: string; password: string }) =>
      this.request<{ user: AuthUserResponse }>('/organizations/invitations/accept', 'POST', data),
    /** For a logged-in person who already has an account. */
    join: (token: string) =>
      this.request<{ user: AuthUserResponse }>('/organizations/invitations/join', 'POST', { token }),
  };

  public projects = {
    list: (params?: { page?: number; limit?: number; search?: string }) => {
      const query = new URLSearchParams();
      if (params?.page) query.append('page', params.page.toString());
      if (params?.limit) query.append('limit', params.limit.toString());
      if (params?.search) query.append('search', params.search);
      return this.request<PaginatedResponse<ProjectDto>>(`/projects?${query.toString()}`);
    },
    getById: (id: string) => this.request<ProjectDto>(`/projects/${id}`),
    create: (data: CreateProjectInput) => this.request<ProjectDto>('/projects', 'POST', data),
    update: (id: string, data: UpdateProjectInput) =>
      this.request<ProjectDto>(`/projects/${id}`, 'PATCH', data),
    delete: (id: string) => this.request<void>(`/projects/${id}`, 'DELETE'),
  };

  public tasks = {
    list: (projectId: string) => this.request<TaskDto[]>(`/projects/${projectId}/tasks`),
    create: (projectId: string, data: CreateTaskInput) =>
      this.request<TaskDto>(`/projects/${projectId}/tasks`, 'POST', data),
    update: (projectId: string, id: string, data: UpdateTaskInput) =>
      this.request<TaskDto>(`/projects/${projectId}/tasks/${id}`, 'PATCH', data),
    move: (projectId: string, id: string, data: MoveTaskInput) =>
      this.request<TaskDto>(`/projects/${projectId}/tasks/${id}/move`, 'POST', data),
    delete: (projectId: string, id: string) =>
      this.request<{ message: string }>(`/projects/${projectId}/tasks/${id}`, 'DELETE'),
    /** Everyone who can open the project. */
    people: (projectId: string) => this.request<ProjectPersonDto[]>(`/projects/${projectId}/people`),
    activity: (projectId: string, id: string) =>
      this.request<TaskActivityDto[]>(`/projects/${projectId}/tasks/${id}/activity`),
  };

  public comments = {
    list: (projectId: string, taskId: string) =>
      this.request<TaskCommentDto[]>(`/projects/${projectId}/tasks/${taskId}/comments`),
    create: (projectId: string, taskId: string, body: string) =>
      this.request<TaskCommentDto>(`/projects/${projectId}/tasks/${taskId}/comments`, 'POST', { body }),
    update: (projectId: string, taskId: string, id: string, body: string) =>
      this.request<TaskCommentDto>(`/projects/${projectId}/tasks/${taskId}/comments/${id}`, 'PATCH', { body }),
    delete: (projectId: string, taskId: string, id: string) =>
      this.request<void>(`/projects/${projectId}/tasks/${taskId}/comments/${id}`, 'DELETE'),
  };

  public labels = {
    list: () => this.request<LabelDto[]>('/labels'),
    create: (data: Omit<LabelDto, 'id'>) => this.request<LabelDto>('/labels', 'POST', data),
    delete: (id: string) => this.request<void>(`/labels/${id}`, 'DELETE'),
  };

  public notifications = {
    list: (cursor?: string) => this.request<NotificationPageDto>(`/notifications?${toQuery({ cursor })}`),
    markRead: (id: string) => this.request<void>(`/notifications/${id}/read`, 'POST'),
  };

  public auditLogs = {
    list: (filter: AuditLogFilter, cursor?: string) =>
      this.request<AuditLogPageDto>(`/audit-logs?${toQuery({ ...filter, cursor })}`),
    /** Address of the CSV file, for the browser to download. */
    exportUrl: (filter: AuditLogFilter) => `${this.baseUrl}/api/v1/audit-logs/export?${toQuery(filter)}`,
  };
}
