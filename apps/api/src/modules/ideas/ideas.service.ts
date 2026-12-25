import { Injectable, NotFoundException } from '@nestjs/common';
import { IdeaDto, IdeaStatus, NotificationType, TenantContext } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateIdeaDto } from './dto/idea.dto';

@Injectable()
export class IdeasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Finds ideas that contain every word of the search. */
  async list({ organizationId, clientId }: TenantContext, userId: string, search = ''): Promise<IdeaDto[]> {
    const words = search.trim().split(/\s+/).filter(Boolean).slice(0, 10);
    // shortcut: shows the 100 ideas with the most votes, add pages when a studio has more.
    const ideas = await this.prisma.idea.findMany({
      where: {
        organizationId,
        AND: words.map((word) => {
          const contains = { contains: word, mode: 'insensitive' as const };
          return { OR: [{ title: contains }, { description: contains }] };
        }),
      },
      orderBy: [{ votes: { _count: 'desc' } }, { createdAt: 'desc' }],
      take: 100,
      include: {
        _count: { select: { votes: true } },
        votes: { where: { userId } },
        author: { select: { id: true, name: true } },
      },
    });
    return ideas.map(({ id, title, description, status, createdAt, votes, author, _count }) => ({
      id,
      title,
      description,
      status: status as IdeaStatus,
      createdAt: createdAt.toISOString(),
      votes: _count.votes,
      hasVoted: votes.length > 0,
      ...(!clientId && { author }),
    }));
  }

  /** The author votes for it from the start. */
  async create({ organizationId }: TenantContext, authorId: string, dto: CreateIdeaDto) {
    return this.prisma.idea.create({
      data: { ...dto, organizationId, authorId, votes: { create: { userId: authorId } } },
      select: { id: true, title: true, description: true, status: true, createdAt: true },
    });
  }

  /** Tells the author and everyone who voted. */
  async setStatus(tenant: TenantContext, actorId: string, id: string, status: IdeaStatus): Promise<void> {
    const idea = await this.getOwn(tenant, id);
    if (idea.status === status) return;
    await this.prisma.idea.update({ where: { id }, data: { status } });
    const followers = new Set([idea.authorId, ...idea.votes.map(({ userId }) => userId)]);
    await this.notifications.notify(NotificationType.IDEA_UPDATED, [...followers], { ideaId: id, actorId });
  }

  async delete(tenant: TenantContext, id: string): Promise<void> {
    await this.getOwn(tenant, id);
    await this.prisma.idea.delete({ where: { id } });
  }

  async vote(tenant: TenantContext, userId: string, id: string): Promise<void> {
    await this.getOwn(tenant, id);
    await this.prisma.ideaVote.createMany({ data: { ideaId: id, userId }, skipDuplicates: true });
  }

  async unvote(tenant: TenantContext, userId: string, id: string): Promise<void> {
    await this.getOwn(tenant, id);
    await this.prisma.ideaVote.deleteMany({ where: { ideaId: id, userId } });
  }

  private async getOwn({ organizationId }: TenantContext, id: string) {
    const idea = await this.prisma.idea.findFirst({ where: { id, organizationId }, include: { votes: true } });
    if (!idea) {
      throw new NotFoundException('Idea not found');
    }
    return idea;
  }
}
