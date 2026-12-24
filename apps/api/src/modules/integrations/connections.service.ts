import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ConnectionDto, ConnectionProvider } from '@threebugs/types';
import { env } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';
import { encrypt } from '../../core/secret';
import { SaveConnectionDto } from './dto/connection.dto';

const toDto = (row: {
  id: string;
  provider: ConnectionProvider;
  repository: string | null;
  token: string | null;
}): ConnectionDto => ({
  provider: row.provider,
  hookUrl: `${env.API_URL}/api/v1/hooks/${row.id}`,
  repository: row.repository,
  hasToken: Boolean(row.token),
});

/** Which GitHub repository and hosting belong to a project. */
@Injectable()
export class ConnectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string, projectId: string): Promise<ConnectionDto[]> {
    await this.assertOwnProject(organizationId, projectId);
    const rows = await this.prisma.projectConnection.findMany({ where: { projectId }, orderBy: { provider: 'asc' } });
    return rows.map(toDto);
  }

  async save(
    organizationId: string,
    projectId: string,
    userId: string,
    provider: ConnectionProvider,
    { secret, repository, token }: SaveConnectionDto,
  ): Promise<ConnectionDto> {
    await this.assertOwnProject(organizationId, projectId);
    if (provider === 'GITHUB' && !repository) {
      throw new BadRequestException('Write the repository like studio/website');
    }
    const where = { projectId_provider: { projectId, provider } };
    const existing = await this.prisma.projectConnection.findUnique({ where });
    const generated = !secret && !existing ? randomBytes(32).toString('hex') : undefined;
    const newSecret = secret ?? generated;
    // A token for one repository must not be used for another one that somebody else enters later.
    const isMoved = existing?.repository !== repository;
    const github = provider === 'GITHUB' && {
      repository,
      token: token ? encrypt(token) : isMoved ? null : undefined,
    };
    const row = newSecret
      ? await this.prisma.projectConnection.upsert({
          where,
          create: { projectId, provider, createdById: userId, secret: encrypt(newSecret), ...github },
          update: { secret: encrypt(newSecret), ...github },
        })
      : await this.prisma.projectConnection.update({ where, data: { ...github } });
    // Vercel makes its own secret, so ours would only confuse.
    return { ...toDto(row), secret: provider === 'VERCEL' ? undefined : generated };
  }

  async delete(organizationId: string, projectId: string, provider: ConnectionProvider): Promise<void> {
    await this.assertOwnProject(organizationId, projectId);
    await this.prisma.projectConnection.deleteMany({ where: { projectId, provider } });
  }

  private async assertOwnProject(organizationId: string, id: string) {
    if ((await this.prisma.project.count({ where: { id, organizationId } })) === 0) {
      throw new NotFoundException('Project not found');
    }
  }
}
