import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { visibleProjects } from '../../../core/prisma/visible-projects';
import { OPEN_STATUSES, ProjectEntity } from '../domain/project.entity';
import { IProjectRepository } from './project.repository.interface';
import { ProjectStatus, TenantContext } from '@threebugs/types';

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

    const [rawList, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      projects: rawList.map((raw: any) => this.mapToDomain(raw)),
      total,
    };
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
