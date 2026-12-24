import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { ChatMessageDto, ChatPageDto, ChatRoomDto, ChatRoomKind, ProjectStatus, UserRole } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { TasksGateway } from '../tasks';

const PAGE_SIZE = 50;
const FIELDS = { id: true, body: true, createdAt: true, author: { select: { id: true, name: true } } } as const;

interface Me {
  id: string;
  organizationId: string;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: TasksGateway,
  ) {}

  /** One room for every project, and one for every other person on the team. */
  async listRooms({ id: userId, organizationId }: Me): Promise<ChatRoomDto[]> {
    const [projects, people, unread] = await Promise.all([
      this.prisma.project.findMany({
        where: { organizationId, status: { not: ProjectStatus.ARCHIVED } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
      this.prisma.user.findMany({
        where: { organizationId, role: { not: UserRole.CLIENT }, id: { not: userId } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
      // Messages from before someone had an account are not new to them.
      this.prisma.$queryRaw<{ roomId: string; count: number }[]>`
        SELECT COALESCE(m."projectId", m."authorId") AS "roomId", COUNT(*)::int AS "count"
        FROM "tb_chat_messages" m
        JOIN "tb_users" u ON u."id" = ${userId}
        LEFT JOIN "tb_chat_reads" r ON r."userId" = u."id" AND r."roomId" = COALESCE(m."projectId", m."authorId")
        WHERE m."organizationId" = ${organizationId}
          AND m."authorId" <> u."id"
          AND (m."projectId" IS NOT NULL OR m."recipientId" = u."id")
          AND m."createdAt" > COALESCE(r."readAt", u."createdAt")
        GROUP BY 1`,
    ]);
    const counts = new Map(unread.map(({ roomId, count }) => [roomId, count]));
    return [
      ...projects.map((room) => ({ ...room, kind: 'projects' as const, unread: counts.get(room.id) ?? 0 })),
      ...people.map((room) => ({
        ...room,
        kind: 'people' as const,
        unread: counts.get(room.id) ?? 0,
        isOnline: this.gateway.isOnline(room.id),
      })),
    ];
  }

  async listMessages(me: Me, kind: ChatRoomKind, roomId: string, cursor?: string): Promise<ChatPageDto> {
    const messages = await this.prisma.chatMessage.findMany({
      where: await this.findRoom(me, kind, roomId),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE_SIZE + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      select: FIELDS,
    });
    const data = messages.slice(0, PAGE_SIZE);
    return {
      data: data as unknown as ChatMessageDto[],
      nextCursor: messages.length > PAGE_SIZE ? data[data.length - 1].id : undefined,
    };
  }

  async send(me: Me, kind: ChatRoomKind, roomId: string, body: string): Promise<ChatMessageDto> {
    await this.findRoom(me, kind, roomId);
    const message = await this.prisma.chatMessage.create({
      data: {
        organizationId: me.organizationId,
        authorId: me.id,
        body,
        ...(kind === 'projects' ? { projectId: roomId } : { recipientId: roomId }),
      },
      select: FIELDS,
    });
    this.gateway.emitChatChanged(kind === 'projects' ? await this.findTeam(me.organizationId) : [me.id, roomId]);
    return message as unknown as ChatMessageDto;
  }

  async markRead(me: Me, kind: ChatRoomKind, roomId: string): Promise<void> {
    const newest = await this.prisma.chatMessage.findFirst({
      where: await this.findRoom(me, kind, roomId),
      orderBy: { createdAt: 'desc' },
    });
    if (!newest) return;
    const data = { readAt: newest.createdAt };
    await this.prisma.chatRead.upsert({
      where: { userId_roomId: { userId: me.id, roomId } },
      create: { userId: me.id, roomId, ...data },
      update: data,
    });
  }

  /** The messages of a room, after checking that it is one of the own studio. */
  private async findRoom({ id, organizationId }: Me, kind: ChatRoomKind, roomId: string) {
    const isOwn =
      kind === 'projects'
        ? await this.prisma.project.count({ where: { id: roomId, organizationId } })
        : roomId !== id &&
          (await this.prisma.user.count({ where: { id: roomId, organizationId, role: { not: UserRole.CLIENT } } }));
    if (!isOwn) {
      throw new NotFoundException('Chat not found');
    }
    return {
      organizationId,
      ...(kind === 'projects'
        ? { projectId: roomId }
        : {
            OR: [
              { authorId: id, recipientId: roomId },
              { authorId: roomId, recipientId: id },
            ],
          }),
    } satisfies Prisma.ChatMessageWhereInput;
  }

  private async findTeam(organizationId: string): Promise<string[]> {
    const team = await this.prisma.user.findMany({
      where: { organizationId, role: { not: UserRole.CLIENT } },
      select: { id: true },
    });
    return team.map(({ id }) => id);
  }
}
