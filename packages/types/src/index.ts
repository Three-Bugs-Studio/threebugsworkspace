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
