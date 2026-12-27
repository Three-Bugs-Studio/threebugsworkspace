import type {
  BillingDto,
  BillingPreviewDto,
  ConnectionDto,
  ConnectionInput,
  ConnectionProvider,
  InvoiceDto,
  PaidPlan,
  PlanChoice,
  SlackConnectionDto,
  SsoDto,
  SsoInput,
  AnalyticsDto,
  AnalyticsFilter,
  AnswerApprovalInput,
  ChatMessageDto,
  ChatPageDto,
  ChatRoomDto,
  ChatRoomKind,
  RecurringTaskDto,
  RecurringTaskInput,
  AuditLogFilter,
  AuditLogPageDto,
  AuthUserResponse,
  CreateInvitationInput,
  DashboardDto,
  CreateProjectInput,
  CreateTaskInput,
  CreateTicketInput,
  IdeaDto,
  IdeaStatus,
  InvitationPreviewDto,
  LabelDto,
  ConfirmPersonInput,
  DeleteStudioInput,
  ListedProjectDto,
  StudioContentsDto,
  StudioPoliciesDto,
  TwoFactorStartDto,
  MoveTaskInput,
  NotificationPageDto,
  OrganizationInvitationDto,
  OrganizationMemberDto,
  OrganizationSettingsDto,
  PaginatedResponse,
  PersonDto,
  ProfileDto,
  ProjectDto,
  ProjectPersonDto,
  TaskActivityDto,
  TaskCommentDto,
  TaskDto,
  TicketDetailDto,
  TicketDto,
  TicketFilter,
  TicketMessageDto,
  UpdateProfileInput,
  UpdateProjectInput,
  UpdateTaskInput,
  UpdateMemberInput,
  UpdateTicketInput,
} from '@threebugs/types';

/** Here a 401 means a wrong password or code, not an old session. */
const LOGIN_PATHS = ['/auth/login', '/auth/two-factor'];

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
          'Content-Type': body instanceof Blob ? body.type : 'application/json',
          ...(this.token && { Authorization: `Bearer ${this.token}` }),
        },
        body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
    }
  }

  private async request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    let response = await this.send(path, method, body);

    if (response.status === 401 && !LOGIN_PATHS.includes(path)) {
      // A refresh token works once, so requests that fail together share one refresh.
      // The tabs of one browser share the token, so they wait for each other. Old browsers have no locks.
      const refresh = () => this.send('/auth/refresh', 'POST', {});
      const locks = globalThis.navigator?.locks as LockManager | undefined;
      this.refreshing ??= (locks ? locks.request('threebugs-refresh', refresh) : refresh()).finally(() => {
        this.refreshing = undefined;
      });
      await this.refreshing;
      response = await this.send(path, method, body);
    }

    if (!response.ok) {
      const { message } = await response.json().catch(() => ({ message: undefined }));
      // An error that nobody expected. The number is also in our log.
      if (response.status === 500) {
        const id = response.headers.get('x-request-id');
        throw new ApiError(`Something went wrong on our side. Please try again.${id ? ` (Number ${id})` : ''}`, 500);
      }
      throw new ApiError(
        [message].flat().filter(Boolean).join('. ') || `Something went wrong (error ${response.status})`,
        response.status,
      );
    }

    return response.status === 204 ? (undefined as T) : response.json();
  }

  public auth = {
    register: (data: { name: string; email: string; password: string; studioName?: string }) =>
      this.request<{ user: AuthUserResponse }>('/auth/register', 'POST', data),
    login: (data: { email: string; password: string }) =>
      this.request<{ user: AuthUserResponse } | { twoFactorRequired: true }>('/auth/login', 'POST', data),
    /** The second step, for people who turned on two-factor login. */
    enterCode: (code: string) => this.request<{ user: AuthUserResponse }>('/auth/two-factor', 'POST', { code }),
    /** Gives out a secret for the app. It is on after the first code. */
    startTwoFactor: (data: ConfirmPersonInput) =>
      this.request<TwoFactorStartDto>('/auth/me/two-factor', 'POST', data),
    turnOnTwoFactor: (code: string) =>
      this.request<{ recoveryCodes: string[] }>('/auth/me/two-factor/confirm', 'POST', { code }),
    turnOffTwoFactor: (code: string) => this.request<void>('/auth/me/two-factor', 'DELETE', { code }),
    logout: () => this.request<{ message: string }>('/auth/logout', 'POST'),
    /** Ends every session of the account, this one included. */
    logoutEverywhere: () => this.request<void>('/auth/logout-everywhere', 'POST'),
    me: () => this.request<ProfileDto>('/auth/me'),
    updateMe: (data: UpdateProfileInput) => this.request<ProfileDto>('/auth/me', 'PATCH', data),
    /** The guide for new people does not open by itself again. */
    finishGuide: () => this.request<void>('/auth/me/guide-done', 'POST'),
    /** Deletes the account for good and ends its sessions. */
    deleteMe: (data: ConfirmPersonInput) => this.request<void>('/auth/me', 'DELETE', data),
    /** For people who are in no studio. */
    startStudio: () => this.request<{ user: AuthUserResponse }>('/auth/me/studio', 'POST'),
    /** Sends a link to the new address. The address changes when it is opened. */
    changeEmail: (data: { email: string; password?: string }) => this.request<void>('/auth/me/email', 'POST', data),
    confirmEmail: (token: string) =>
      this.request<{ user: AuthUserResponse }>('/auth/confirm-email', 'POST', { token }),
    forgotPassword: (email: string) => this.request<void>('/auth/forgot-password', 'POST', { email }),
    resetPassword: (data: { token: string; password: string }) =>
      this.request<{ user: AuthUserResponse }>('/auth/reset-password', 'POST', data),
  };

  public organization = {
    /** Everyone who is not a client. */
    team: () => this.request<PersonDto[]>('/organizations/team'),
    updateSettings: (data: Partial<OrganizationSettingsDto>) =>
      this.request<OrganizationSettingsDto>('/organizations/settings', 'PATCH', data),
  };

  public studio = {
    /** Counts what would be deleted together with the studio. */
    contents: () => this.request<StudioContentsDto>('/organizations/contents'),
    delete: (data: DeleteStudioInput) => this.request<void>('/organizations', 'DELETE', data),
    policies: () => this.request<StudioPoliciesDto>('/organizations/policies'),
    savePolicies: (data: StudioPoliciesDto) =>
      this.request<StudioPoliciesDto>('/organizations/policies', 'PUT', data),
  };

  public members = {
    list: () => this.request<OrganizationMemberDto[]>('/organizations/members'),
    update: (id: string, data: UpdateMemberInput) =>
      this.request<void>(`/organizations/members/${id}`, 'PATCH', data),
    remove: (id: string) => this.request<void>(`/organizations/members/${id}`, 'DELETE'),
    /** For somebody who lost their phone and their recovery codes. */
    removeTwoFactor: (id: string) => this.request<void>(`/organizations/members/${id}/two-factor`, 'DELETE'),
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
      return this.request<PaginatedResponse<ListedProjectDto>>(`/projects?${query.toString()}`);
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

  public approvals = {
    request: (projectId: string, id: string) =>
      this.request<void>(`/projects/${projectId}/tasks/${id}/approval-request`, 'POST'),
    withdraw: (projectId: string, id: string) =>
      this.request<void>(`/projects/${projectId}/tasks/${id}/approval-request`, 'DELETE'),
    answer: (projectId: string, id: string, data: AnswerApprovalInput) =>
      this.request<void>(`/projects/${projectId}/tasks/${id}/approval`, 'POST', data),
  };

  /** The task waits until the other one is done. */
  public dependencies = {
    add: (projectId: string, id: string, dependsOnTaskId: string) =>
      this.request<TaskDto>(`/projects/${projectId}/tasks/${id}/dependencies`, 'POST', { dependsOnTaskId }),
    remove: (projectId: string, id: string, dependsOnTaskId: string) =>
      this.request<TaskDto>(`/projects/${projectId}/tasks/${id}/dependencies/${dependsOnTaskId}`, 'DELETE'),
  };

  public recurringTasks = {
    list: (projectId: string) => this.request<RecurringTaskDto[]>(`/projects/${projectId}/recurring-tasks`),
    create: (projectId: string, data: RecurringTaskInput) =>
      this.request<RecurringTaskDto>(`/projects/${projectId}/recurring-tasks`, 'POST', data),
    setActive: (projectId: string, id: string, isActive: boolean) =>
      this.request<void>(`/projects/${projectId}/recurring-tasks/${id}`, 'PATCH', { isActive }),
    delete: (projectId: string, id: string) =>
      this.request<void>(`/projects/${projectId}/recurring-tasks/${id}`, 'DELETE'),
  };

  public dashboard = () => this.request<DashboardDto>('/dashboard');

  public analytics = (filter: AnalyticsFilter) => this.request<AnalyticsDto>(`/analytics?${toQuery(filter)}`);

  public chat = {
    rooms: () => this.request<ChatRoomDto[]>('/chat/rooms'),
    messages: (kind: ChatRoomKind, id: string, cursor?: string) =>
      this.request<ChatPageDto>(`/chat/${kind}/${id}/messages?${toQuery({ cursor })}`),
    send: (kind: ChatRoomKind, id: string, body: string) =>
      this.request<ChatMessageDto>(`/chat/${kind}/${id}/messages`, 'POST', { body }),
    markRead: (kind: ChatRoomKind, id: string) => this.request<void>(`/chat/${kind}/${id}/read`, 'POST'),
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

  public tickets = {
    list: (filter: TicketFilter) => this.request<TicketDto[]>(`/tickets?${toQuery(filter)}`),
    get: (id: string) => this.request<TicketDetailDto>(`/tickets/${id}`),
    create: (data: CreateTicketInput) => this.request<TicketDto>('/tickets', 'POST', data),
    update: (id: string, data: UpdateTicketInput) => this.request<void>(`/tickets/${id}`, 'PATCH', data),
    reply: (id: string, body: string) =>
      this.request<TicketMessageDto>(`/tickets/${id}/messages`, 'POST', { body }),
    /** A JPEG. */
    addScreenshot: (id: string, image: Blob) => this.request<void>(`/tickets/${id}/screenshot`, 'PUT', image),
  };

  public ideas = {
    list: (search?: string) => this.request<IdeaDto[]>(`/ideas?${toQuery({ search })}`),
    create: (data: { title: string; description?: string }) => this.request<IdeaDto>('/ideas', 'POST', data),
    setStatus: (id: string, status: IdeaStatus) => this.request<void>(`/ideas/${id}`, 'PATCH', { status }),
    delete: (id: string) => this.request<void>(`/ideas/${id}`, 'DELETE'),
    vote: (id: string) => this.request<void>(`/ideas/${id}/vote`, 'PUT'),
    unvote: (id: string) => this.request<void>(`/ideas/${id}/vote`, 'DELETE'),
  };

  public auditLogs = {
    list: (filter: AuditLogFilter, cursor?: string) =>
      this.request<AuditLogPageDto>(`/audit-logs?${toQuery({ ...filter, cursor })}`),
    /** Address of the CSV file, for the browser to download. */
    exportUrl: (filter: AuditLogFilter) => `${this.baseUrl}/api/v1/audit-logs/export?${toQuery(filter)}`,
  };

  public billing = {
    get: () => this.request<BillingDto>('/billing'),
    preview: (choice: PlanChoice) => this.request<BillingPreviewDto>('/billing/preview', 'POST', choice),
    /** Both answer with the page to open. */
    checkout: (choice: PlanChoice) => this.request<{ url: string }>('/billing/checkout', 'POST', choice),
    portal: () => this.request<{ url: string }>('/billing/portal', 'POST'),
    changePlan: (plan: PaidPlan) => this.request<void>('/billing/plan', 'PUT', { plan }),
    addCoupon: (coupon: string) => this.request<void>('/billing/coupon', 'POST', { coupon }),
    invoices: () => this.request<InvoiceDto[]>('/billing/invoices'),
    invoicePdf: (id: string) => this.request<{ url: string }>(`/billing/invoices/${id}/pdf`),
  };

  public slack = {
    get: () => this.request<{ connection: SlackConnectionDto | null }>('/integrations/slack'),
    /** Without an address it tries the saved one again. */
    save: (secretUrl?: string) => this.request<void>('/integrations/slack', 'PUT', { secretUrl }),
    delete: () => this.request<void>('/integrations/slack', 'DELETE'),
  };

  public sso = {
    get: () => this.request<SsoDto>('/auth/sso'),
    save: (data: SsoInput) => this.request<void>('/auth/sso', 'PUT', data),
    delete: () => this.request<void>('/auth/sso', 'DELETE'),
  };

  public connections = {
    list: (projectId: string) => this.request<ConnectionDto[]>(`/projects/${projectId}/connections`),
    save: (projectId: string, provider: ConnectionProvider, data: ConnectionInput) =>
      this.request<ConnectionDto>(`/projects/${projectId}/connections/${provider}`, 'PUT', data),
    delete: (projectId: string, provider: ConnectionProvider) =>
      this.request<void>(`/projects/${projectId}/connections/${provider}`, 'DELETE'),
  };
}
