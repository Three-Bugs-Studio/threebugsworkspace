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

export enum DomainStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  FAILED = 'FAILED',
}

export enum ScanStatus {
  PENDING = 'PENDING',
  CLEAN = 'CLEAN',
  INFECTED = 'INFECTED',
  FAILED = 'FAILED',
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
  organizationId: string;
  workspaceId: string;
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

export interface TenantContext {
  organizationId: string;
  workspaceId?: string | null;
  organizationName?: string;
  workspaceName?: string;
}

export interface OrganizationInvitationDto extends BaseEntity {
  organizationId: string;
  email: string;
  role: UserRole;
  token: string;
  invitedById: string;
  status: InvitationStatus;
  expiresAt: Date;
}

export interface CustomDomainDto extends BaseEntity {
  organizationId: string;
  domain: string;
  verificationToken: string;
  isVerified: boolean;
  status: DomainStatus;
}

export interface AttachmentDto {
  id: string;
  organizationId: string;
  workspaceId?: string | null;
  projectId?: string | null;
  uploaderId: string;
  filename: string;
  fileKey: string;
  mimeType: string;
  sizeBytes: number;
  publicUrl: string;
  scanStatus: ScanStatus;
  scanResult?: string | null;
  uploadedAt: Date;
  scannedAt?: Date | null;
}

export interface InitiateUploadDto {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  workspaceId?: string;
  projectId?: string;
}

export interface PresignedPartUrlDto {
  partNumber: number;
  url: string;
}

export interface UploadPartTag {
  partNumber: number;
  etag: string;
}

export interface CompleteUploadDto {
  fileKey: string;
  uploadId: string;
  parts: UploadPartTag[];
  filename: string;
  mimeType: string;
  sizeBytes: number;
  workspaceId?: string;
  projectId?: string;
}

export interface TaskDependencyDto {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  dependsOnTask?: TaskDto;
  createdAt: Date;
}

export interface TaskDto extends BaseEntity {
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  organizationId: string;
  workspaceId: string;
  projectId: string;
  assigneeId?: string | null;
  creatorId: string;
  dueDate?: Date | null;
  dependencies?: TaskDependencyDto[];
  dependents?: TaskDependencyDto[];
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  dueDate?: Date;
  dependsOnTaskIds?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: Date | null;
}

export interface MoveTaskInput {
  targetStatus: TaskStatus;
  targetPosition: number;
}

export interface AddDependencyInput {
  dependsOnTaskId: string;
}

export interface UserPresence {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  joinedAt: Date;
}

export interface KanbanBoardSocketEvents {
  'join_project': { projectId: string };
  'leave_project': { projectId: string };
  'task:created': TaskDto;
  'task:updated': TaskDto;
  'task:moved': { taskId: string; status: TaskStatus; position: number; updatedBy: string };
  'task:deleted': { taskId: string };
  'presence:users': UserPresence[];
}
