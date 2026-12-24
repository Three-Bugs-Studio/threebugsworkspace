import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ProjectEntity } from '../domain/project.entity';
import { IProjectRepository } from './project.repository.interface';
import { ProjectStatus } from '@threebugs/types';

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

  async findById(id: string, organizationId: string): Promise<ProjectEntity | null> {
    const raw = await this.prisma.project.findFirst({ where: { id, organizationId } });
    return raw ? this.mapToDomain(raw) : null;
  }

  async findBySlug(slug: string): Promise<ProjectEntity | null> {
    const raw = await this.prisma.project.findUnique({ where: { slug } });
    return raw ? this.mapToDomain(raw) : null;
  }

  async findAll(params: { organizationId: string; page: number; limit: number; search?: string }): Promise<{ projects: ProjectEntity[]; total: number }> {
    const { organizationId, page, limit, search } = params;
    const where = {
      organizationId,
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
