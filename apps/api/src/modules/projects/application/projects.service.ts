import { Injectable, Inject, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { IProjectRepository, PROJECT_REPOSITORY_TOKEN } from '../infrastructure/project.repository.interface';
import { ProjectEntity } from '../domain/project.entity';
import { ProjectCreatedEvent } from '../domain/events/project-created.event';
import { CreateProjectDto, UpdateProjectDto } from './dtos';
import { EventBusService } from '../../../core/event-bus/event-bus.service';
import { PlansService } from '../../plans';
import { ListedProjectDto, ProjectStatus, PaginatedResponse, TenantContext } from '@threebugs/types';
import { slugify } from '@threebugs/utils';
import { randomUUID } from 'crypto';

export const PROJECT_COMPLETED = 'project.completed';
const NAME_TAKEN = 'You already have a project with this name';

@Injectable()
export class ProjectsService {
  constructor(
    @Inject(PROJECT_REPOSITORY_TOKEN)
    private readonly projectRepository: IProjectRepository,
    private readonly eventBus: EventBusService,
    private readonly plans: PlansService,
  ) {}

  async createProject(tenant: TenantContext, dto: CreateProjectDto): Promise<ProjectEntity> {
    if (!tenant.workspaceId) {
      throw new ForbiddenException('You are not part of a studio');
    }

    const slug = slugify(dto.name);
    const existing = await this.projectRepository.findBySlug(tenant.organizationId, slug);
    if (existing) {
      throw new ConflictException(NAME_TAKEN);
    }
    await this.assertRoom(tenant.organizationId);

    const project = new ProjectEntity(
      randomUUID(),
      dto.name,
      slug,
      dto.description || null,
      ProjectStatus.ACTIVE,
      tenant.organizationId,
      tenant.workspaceId,
      new Date(),
      new Date(),
    );

    const saved = await this.projectRepository.save(project);

    this.eventBus.emit(
      'project.created',
      new ProjectCreatedEvent(saved.id, saved.name, saved.organizationId, saved.workspaceId, saved.createdAt),
    );

    return saved;
  }

  async getProjectById(id: string, tenant: TenantContext): Promise<ProjectEntity> {
    const project = await this.projectRepository.findById(id, tenant);
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return project;
  }

  async listProjects(params: { tenant: TenantContext; page?: number; limit?: number; search?: string }): Promise<PaginatedResponse<ListedProjectDto>> {
    const page = params.page || 1;
    const limit = params.limit || 20;
    const { projects, total } = await this.projectRepository.findAll({
      tenant: params.tenant,
      page,
      limit,
      search: params.search,
    });

    const progressOf = await this.projectRepository.getProgress(params.tenant, projects.map(({ id }) => id));
    const totalPages = Math.ceil(total / limit);

    return {
      data: projects.map((project) => ({ ...project, progress: progressOf(project.id) })),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async updateProject(id: string, tenant: TenantContext, dto: UpdateProjectDto): Promise<ProjectEntity> {
    const project = await this.getProjectById(id, tenant);

    if (dto.name) {
      const newSlug = slugify(dto.name);
      if (newSlug !== project.slug) {
        const existing = await this.projectRepository.findBySlug(tenant.organizationId, newSlug);
        if (existing && existing.id !== id) {
          throw new ConflictException(NAME_TAKEN);
        }
        project.slug = newSlug;
      }
    }

    const wasCompleted = project.status === ProjectStatus.COMPLETED;
    const wasOpen = project.isOpen;
    project.updateDetails(dto.name, dto.description);
    if (dto.status) {
      project.updateStatus(dto.status);
    }
    // Reopening takes a place, like a new project does.
    if (!wasOpen && project.isOpen) await this.assertRoom(tenant.organizationId);

    const saved = await this.projectRepository.save(project);
    if (!wasCompleted && saved.status === ProjectStatus.COMPLETED) this.eventBus.emit(PROJECT_COMPLETED, saved);
    return saved;
  }

  async deleteProject(id: string, tenant: TenantContext): Promise<boolean> {
    await this.getProjectById(id, tenant);
    return this.projectRepository.delete(id);
  }

  /** How many projects count towards the limit of the plan. */
  async countOpen(organizationId: string): Promise<number> {
    return this.projectRepository.countOpen(organizationId);
  }

  private async assertRoom(organizationId: string): Promise<void> {
    await this.plans.assertRoomForProject(organizationId, await this.countOpen(organizationId));
  }
}
