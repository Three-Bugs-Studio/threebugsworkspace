import type { PaidPlan, Plan } from './plans';

export * from './plans';

export enum ProjectStatus {
  PLANNED = 'PLANNED',
  ACTIVE = 'ACTIVE',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  ARCHIVED = 'ARCHIVED',
}

export enum UserRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
  CLIENT = 'CLIENT',
}

export enum InvitationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
}

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  IN_REVIEW = 'IN_REVIEW',
  DONE = 'DONE',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectDto extends BaseEntity {
  name: string;
  slug: string;
  description?: string | null;
  status: ProjectStatus;
  organizationId: string;
  workspaceId: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  status?: ProjectStatus;
}

export interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginatedMeta;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  organizationId?: string | null;
  workspaceId?: string | null;
  /** The studio demands two-factor login, and this person has not turned it on. */
  needsTwoFactor?: boolean;
}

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

/** The name of the studio, and how dates, numbers and money look for everyone in it. */
export interface OrganizationSettingsDto {
  name: string;
  locale: string;
  currency: string;
  /** Empty: everyone sees the time zone of their own device. */
  timezone: string | null;
  /** 0 is Sunday, 1 is Monday. */
  weekStartsOn: number;
}

/** How many days a session of the team can last. */
export const SESSION_DAYS = [1, 7, 30] as const;
export type SessionDays = (typeof SESSION_DAYS)[number];

/** The rules that an owner sets for the team. */
export interface StudioPoliciesDto {
  /** Then people log in again, also when they were active. Empty: no limit. */
  sessionDays: SessionDays | null;
  /** Only addresses of these domains can join the team, such as studio.com. Empty: any address. */
  emailDomains: string[];
  /** The team can only work after turning on two-factor login. Not for clients and company logins. */
  requireTwoFactor: boolean;
}

export const LOCALES = ['en-US', 'en-GB', 'vi-VN', 'de-DE', 'fr-FR', 'ja-JP'] as const;

/** The logged-in user with their own settings. */
export interface ProfileDto extends AuthUserResponse {
  timezone: string | null;
  hasPassword: boolean;
  twoFactor: { isOn: boolean; recoveryCodesLeft: number };
  /** The studio demands two-factor login. Nothing else works before it is on. */
  needsTwoFactor: boolean;
  mutedNotifications: NotificationType[];
  emailNotifications: NotificationType[];
  /** One email a day with the own tasks that are due. Clients never get it. */
  dueReminders: boolean;
  /** When they finished or skipped the guide for new people. Empty: it opens by itself. */
  guideDoneAt: string | null;
  organization: OrganizationSettingsDto | null;
  /** What the studio may use. Without billing on the server it is the biggest plan. */
  plan: Plan;
}

/** For the app on the phone. */
export interface TwoFactorStartDto {
  /** To type in by hand. */
  secret: string;
  /** The same with the names of the app and the account, for the picture to scan. */
  address: string;
}

/** Asked before something that cannot be undone: the password, or the email address of an account without one. */
export interface ConfirmPersonInput {
  password?: string;
  email?: string;
}

export interface DeleteStudioInput extends ConfirmPersonInput {
  /** The name of the studio. */
  name: string;
}

/** What is deleted together with a studio. */
export interface StudioContentsDto {
  projects: number;
  tasks: number;
  people: number;
}

export type UpdateProfileInput = Partial<
  Pick<ProfileDto, 'name' | 'avatarUrl' | 'timezone' | 'mutedNotifications' | 'emailNotifications' | 'dueReminders'>
>;

export interface TenantContext {
  organizationId: string;
  workspaceId?: string | null;
  /** The user id when the user is a client. Clients only see the projects shared with them. */
  clientId?: string;
}

export interface OrganizationInvitationDto extends BaseEntity {
  organizationId: string;
  email: string;
  role: UserRole;
  invitedById: string;
  projectIds: string[];
  status: InvitationStatus;
  expiresAt: Date;
}

export interface CreateInvitationInput {
  email: string;
  role: UserRole;
  /** For clients: the projects they may see. */
  projectIds?: string[];
}

export interface UpdateMemberInput {
  role: UserRole;
  /** For clients: every project they may see. */
  projectIds?: string[];
}

export interface InvitationPreviewDto {
  organizationName: string;
  email: string;
  role: UserRole;
  hasAccount: boolean;
}

export interface OrganizationMemberDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** Only filled for clients. Everyone else sees all projects. */
  projectIds: string[];
  hasTwoFactor: boolean;
}

export interface PersonDto {
  id: string;
  name: string;
}

export interface ProjectPersonDto extends PersonDto {
  role: UserRole;
}

export interface LabelDto {
  id: string;
  name: string;
  /** Like #ff6a00. */
  color: string;
}

export interface TaskCommentDto {
  id: string;
  /** Empty when it was written on GitHub. */
  author?: PersonDto | null;
  githubAuthor?: string | null;
  /** Markdown. Empty when the comment was deleted. */
  body: string;
  editedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
}

export interface TaskActivityDto {
  id: string;
  /** Empty when the system made the change. */
  actor?: PersonDto | null;
  field: string;
  from?: string | null;
  to?: string | null;
  /** Of a commit, pull request or deployment. */
  url?: string | null;
  createdAt: string;
}

export enum NotificationType {
  ASSIGNED = 'ASSIGNED',
  COMMENTED = 'COMMENTED',
  MENTIONED = 'MENTIONED',
  TICKET_OPENED = 'TICKET_OPENED',
  TICKET_UPDATED = 'TICKET_UPDATED',
  IDEA_UPDATED = 'IDEA_UPDATED',
  APPROVAL_REQUESTED = 'APPROVAL_REQUESTED',
  APPROVAL_GIVEN = 'APPROVAL_GIVEN',
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
}

export interface NotificationDto {
  id: string;
  type: NotificationType;
  actor: PersonDto;
  /** Of the task, ticket or idea that it is about. */
  title: string;
  /** Where the website shows it. */
  path: string;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationPageDto {
  data: NotificationDto[];
  nextCursor?: string;
  unread: number;
}

export enum TicketStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export interface TicketDto {
  id: string;
  subject: string;
  status: TicketStatus;
  author: PersonDto;
  assignee?: PersonDto | null;
  project?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessageDto {
  id: string;
  author: PersonDto;
  body: string;
  createdAt: string;
}

export interface TicketDetailDto extends TicketDto {
  messages: TicketMessageDto[];
  /** Works for one hour. */
  screenshotUrl?: string;
  /** Only for the team. */
  details?: {
    userAgent?: string | null;
    viewport?: string | null;
    autoReplySentAt?: string | null;
    autoReplyError?: string | null;
  };
}

export interface TicketFilter {
  status?: TicketStatus;
  assigneeId?: string;
}

export interface CreateTicketInput {
  subject: string;
  body: string;
  projectId?: string;
  viewport?: string;
}

export interface UpdateTicketInput {
  status?: TicketStatus;
  assigneeId?: string | null;
}

export enum IdeaStatus {
  NEW = 'NEW',
  PLANNED = 'PLANNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RELEASED = 'RELEASED',
  DECLINED = 'DECLINED',
}

export interface IdeaDto {
  id: string;
  title: string;
  description?: string | null;
  status: IdeaStatus;
  votes: number;
  hasVoted: boolean;
  /** Only for the team: clients of different companies do not learn about each other. */
  author?: PersonDto;
  createdAt: string;
}

export enum Frequency {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
}

export interface RecurringTaskInput {
  title: string;
  description?: string;
  assigneeId?: string;
  priority?: TaskPriority;
  isInternal?: boolean;
  frequency: Frequency;
  /** The first day, like 2026-01-31. It also decides the day of the week or month. */
  startOn: string;
}

export interface RecurringTaskDto {
  id: string;
  title: string;
  frequency: Frequency;
  assignee?: PersonDto | null;
  nextRunOn: string;
  isActive: boolean;
}

export interface AnalyticsFilter {
  projectId?: string;
  memberId?: string;
  /** Days, like 2026-01-31. */
  from: string;
  to: string;
}

export interface DashboardTaskDto {
  id: string;
  title: string;
  approval: ApprovalStatus | null;
  dueDate: Date | null;
  isLate: boolean;
  assignee: PersonDto | null;
  project: { id: string; name: string };
}

export interface ProjectProgressDto {
  total: number;
  done: number;
  late: number;
  /** The next day from today on when an open task is due. */
  nextDueDate: Date | null;
}

/** A project in a list, where people want to see how it is going. */
export type ListedProjectDto = ProjectDto & { progress: ProjectProgressDto };

export interface DashboardDto {
  /** The day it is for the studio, like 2026-01-31. */
  today: string;
  /** Clients: tasks to approve. The team: changes a client wants, and late tasks. At most 50. */
  waiting: DashboardTaskDto[];
  waitingTotal: number;
  /** Three of them, the active ones first. */
  projects: Pick<ListedProjectDto, 'id' | 'name' | 'description' | 'status' | 'progress'>[];
  /** Tasks of the projects that still run, by status. */
  taskCounts: Record<TaskStatus, number>;
  /** Open tasks with a due date in those projects, the oldest first. At most 500. */
  due: (Pick<DashboardTaskDto, 'id' | 'title' | 'project'> & { dueDate: Date })[];
  /** What the studio has done already. Only for owners and admins. */
  steps: { project: boolean; task: boolean; client: boolean } | null;
}

export interface AnalyticsDto {
  days: {
    date: string;
    completed: number;
    /** Open at the end of the day. Null for a day that has not come yet. */
    open: number | null;
    /** What would still be open if every task was done on its due date. */
    planned: number;
  }[];
  completed: number;
  /** From the start of the work to its end. Null when nothing was measured. */
  averageCycleDays: number | null;
}

export type ChatRoomKind = 'projects' | 'people';

export interface ChatRoomDto {
  kind: ChatRoomKind;
  /** Of the project or of the other person. */
  id: string;
  name: string;
  unread: number;
  /** Only for people. */
  isOnline?: boolean;
}

export interface ChatMessageDto {
  id: string;
  author: PersonDto;
  body: string;
  createdAt: string;
}

export interface ChatPageDto {
  /** Newest first. */
  data: ChatMessageDto[];
  nextCursor?: string;
}

export interface AuditLogDto {
  id: string;
  actorId: string;
  actorEmail: string;
  ip?: string | null;
  method: string;
  path: string;
  action: string;
  changes: Record<string, { from?: unknown; to?: unknown }>;
  createdAt: string;
}

export interface AuditLogFilter {
  /** ISO moments: from is included, to is not. */
  from?: string;
  to?: string;
  actorId?: string;
  action?: string;
}

export interface AuditLogPageDto {
  data: AuditLogDto[];
  nextCursor?: string;
  /** Every action found in the log, for the filter. */
  actions: string[];
}

export interface TaskDependencyDto {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  dependsOnTask?: TaskDto;
  createdAt: Date;
}

/** What the client said about a task. */
export enum ApprovalStatus {
  REQUESTED = 'REQUESTED',
  APPROVED = 'APPROVED',
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
}

export interface AnswerApprovalInput {
  approved: boolean;
  /** What to change. Needed when it is not approved. */
  comment?: string;
  /** Of the task that the client saw, so that nobody approves a text that has changed since. */
  updatedAt: string;
}

export interface TaskDto extends BaseEntity {
  /** Counts up in each project. Commits mention it as TASK-12. */
  number: number;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  organizationId: string;
  workspaceId: string;
  projectId: string;
  assigneeId?: string | null;
  assignee?: PersonDto | null;
  /** Hidden from clients. */
  isInternal: boolean;
  /** Empty when nobody asked the client. */
  approval?: ApprovalStatus | null;
  labels?: LabelDto[];
  creatorId: string;
  startDate?: Date | null;
  dueDate?: Date | null;
  /** When work on it really began and ended. */
  startedAt?: Date | null;
  completedAt?: Date | null;
  dependencies?: TaskDependencyDto[];
  dependents?: TaskDependencyDto[];
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  isInternal?: boolean;
  labelIds?: string[];
  startDate?: string;
  dueDate?: string;
  dependsOnTaskIds?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  isInternal?: boolean;
  labelIds?: string[];
  startDate?: string | null;
  dueDate?: string | null;
}

export interface MoveTaskInput {
  targetStatus: TaskStatus;
  targetPosition: number;
}

export interface AddDependencyInput {
  dependsOnTaskId: string;
}

/** Clients receive this too, so it has no email address. */
export interface UserPresence {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  joinedAt: Date;
}

export interface KanbanBoardSocketEvents {
  'join_project': { projectId: string };
  'leave_project': { projectId: string };
  /** The access token was accepted. */
  ready: void;
  /** Something changed on the board. Carries no content, because some tasks are hidden from clients. */
  'tasks:changed': void;
  /** The user has a new notification. */
  notification: void;
  'presence:users': UserPresence[];
}

export interface BillingDto {
  isEnabled: boolean;
  plan: Plan;
  /** As Paddle calls it, such as active or past_due. Empty: never subscribed. */
  status: string | null;
  /** The ones that count towards the limit of the plan. */
  openProjects: number;
}

export interface PlanChoice {
  plan: PaidPlan;
  coupon?: string;
}

/** Amounts are in the smallest unit of the currency, such as cents. */
export interface BillingPreviewDto {
  currency: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  /** Only when the plan changes: what is charged right away, or counts towards the next invoice. */
  change?: { isCharge: boolean; amount: number };
}

export interface InvoiceDto {
  id: string;
  number: string | null;
  createdAt: string;
  currency: string;
  total: number;
  status: string | null;
  hasPdf: boolean;
}

export interface SlackConnectionDto {
  isActive: boolean;
  lastError: string | null;
}

export interface SsoInput {
  entryPoint: string;
  issuer: string;
  certificate: string;
  groupAttribute: string;
  adminGroup: string;
  memberGroup: string;
  sessionHours: number;
  isRequired: boolean;
}

export interface SsoDto {
  /** Empty until it is set up. */
  connection: SsoInput | null;
  /** What the identity provider needs to know. */
  loginUrl: string;
  callbackUrl: string;
}

export const CONNECTION_PROVIDERS = ['GITHUB', 'VERCEL', 'NETLIFY'] as const;
export type ConnectionProvider = (typeof CONNECTION_PROVIDERS)[number];

export interface ConnectionInput {
  /** Empty: keeps the old one, or makes a new one. */
  secret?: string;
  repository?: string;
  /** Empty: keeps the old one. */
  token?: string;
}

export interface ConnectionDto {
  provider: ConnectionProvider;
  hookUrl: string;
  repository: string | null;
  hasToken: boolean;
  /** Only right after it was made. */
  secret?: string;
}
