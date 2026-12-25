import { TenantContext } from '@threebugs/types';
import { ProjectEntity } from '../domain/project.entity';

export interface IProjectRepository {
  findById(id: string, tenant: TenantContext): Promise<ProjectEntity | null>;
  findBySlug(organizationId: string, slug: string): Promise<ProjectEntity | null>;
  findAll(params: { tenant: TenantContext; page: number; limit: number; search?: string }): Promise<{ projects: ProjectEntity[]; total: number }>;
  countOpen(organizationId: string): Promise<number>;
  save(project: ProjectEntity): Promise<ProjectEntity>;
  delete(id: string): Promise<boolean>;
}

export const PROJECT_REPOSITORY_TOKEN = Symbol('IProjectRepository');
