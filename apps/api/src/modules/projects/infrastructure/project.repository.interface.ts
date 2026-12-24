import { ProjectEntity } from '../domain/project.entity';

export interface IProjectRepository {
  findById(id: string, organizationId: string): Promise<ProjectEntity | null>;
  findBySlug(slug: string): Promise<ProjectEntity | null>;
  findAll(params: { organizationId: string; page: number; limit: number; search?: string }): Promise<{ projects: ProjectEntity[]; total: number }>;
  save(project: ProjectEntity): Promise<ProjectEntity>;
  delete(id: string): Promise<boolean>;
}

export const PROJECT_REPOSITORY_TOKEN = Symbol('IProjectRepository');
