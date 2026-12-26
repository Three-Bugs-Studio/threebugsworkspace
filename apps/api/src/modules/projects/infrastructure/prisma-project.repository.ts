import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { activeFirst, getProgress } from '../../../core/prisma/project-progress';
import { visibleProjects } from '../../../core/prisma/visible-projects';
import { OPEN_STATUSES, ProjectEntity } from '../domain/project.entity';
import { IProjectRepository } from './project.repository.interface';
import { ProjectStatus, TenantContext } from '@threebugs/types';
import { dayIn } from '@threebugs/utils';

@Injectable()
export class PrismaProjectRepository implements IProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(raw: any): ProjectEntity {
    return new ProjectEntity(
      raw.id,
      raw.name,
      raw.slug,
      raw.description,
      raw.status as ProjectStatus,
      raw.organizationId,
      raw.workspaceId,
      raw.createdAt,
      raw.updatedAt,
    );
  }

  async findById(id: string, tenant: TenantContext): Promise<ProjectEntity | null> {
    const raw = await this.prisma.project.findFirst({ where: { id, ...visibleProjects(tenant) } });
    return raw ? this.mapToDomain(raw) : null;
  }

  async findBySlug(organizationId: string, slug: string): Promise<ProjectEntity | null> {
    const raw = await this.prisma.project.findUnique({ where: { organizationId_slug: { organizationId, slug } } });
    return raw ? this.mapToDomain(raw) : null;
  }

  async findAll(params: { tenant: TenantContext; page: number; limit: number; search?: string }): Promise<{ projects: ProjectEntity[]; total: number }> {
    const { tenant, page, limit, search } = params;
    const where = {
      ...visibleProjects(tenant),
      ...(search && { name: { contains: search, mode: 'insensitive' as const } }),
    };

    // The database would sort the statuses in another order, so only the page is loaded in full.
    const all = await this.prisma.project.findMany({
      where,
      select: { id: true, status: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    const ids = activeFirst(all).slice((page - 1) * limit, page * limit).map(({ id }) => id);
    const rows = await this.prisma.project.findMany({ where: { id: { in: ids } } });

    return {
      projects: ids.flatMap((id) => rows.find((row) => row.id === id) ?? []).map((raw) => this.mapToDomain(raw)),
      total: all.length,
    };
  }

  async getProgress(tenant: TenantContext, projectIds: string[]) {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({ where: { id: tenant.organizationId } });
    return getProgress(this.prisma, tenant, projectIds, new Date(dayIn(new Date(), timezone ?? undefined)));
  }

  async countOpen(organizationId: string): Promise<number> {
    return this.prisma.project.count({ where: { organizationId, status: { in: OPEN_STATUSES } } });
  }

  async save(project: ProjectEntity): Promise<ProjectEntity> {
    const raw = await this.prisma.project.upsert({
      where: { id: project.id },
      create: {
        id: project.id,
        name: project.name,
        slug: project.slug,
        description: project.description,
        status: project.status,
        organizationId: project.organizationId,
        workspaceId: project.workspaceId,
      },
      update: {
        name: project.name,
        slug: project.slug,
        description: project.description,
        status: project.status,
      },
    });

    return this.mapToDomain(raw);
  }

  async delete(id: string): Promise<boolean> {
    await this.prisma.project.delete({ where: { id } });
    return true;
  }
}
