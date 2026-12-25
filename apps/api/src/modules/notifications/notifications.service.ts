import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationPageDto, NotificationType, TenantContext } from '@threebugs/types';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleTasks } from '../../core/prisma/visible-projects';

export const NOTIFICATION_CREATED = 'notification.created';
const PAGE_SIZE = 20;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  /** Nobody is told about their own actions. */
  async notify(type: NotificationType, userIds: string[], about: { taskId: string; actorId: string }): Promise<void> {
    const recipients = userIds.filter((id) => id !== about.actorId);
    if (recipients.length === 0) return;
    try {
      await this.prisma.notification.createMany({ data: recipients.map((userId) => ({ userId, type, ...about })) });
      recipients.forEach((userId) => this.eventBus.emit(NOTIFICATION_CREATED, userId));
    } catch (err: any) {
      // The change itself is already saved, so it must not look like it failed.
      this.logger.error(`Could not notify about task ${about.taskId}: ${err.message}`);
    }
  }

  async list(userId: string, tenant: TenantContext, cursor?: string): Promise<NotificationPageDto> {
    // Checked when reading, because the access may have been taken away since.
    const where = { userId, task: visibleTasks(tenant) };
    const [rows, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: PAGE_SIZE + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        select: {
          id: true,
          type: true,
          readAt: true,
          createdAt: true,
          actor: { select: { id: true, name: true } },
          task: { select: { id: true, title: true, projectId: true } },
        },
      }),
      this.prisma.notification.count({ where: { ...where, readAt: null } }),
    ]);
    const data = rows.slice(0, PAGE_SIZE);
    return {
      data: data as unknown as NotificationPageDto['data'],
      nextCursor: rows.length > PAGE_SIZE ? data[PAGE_SIZE - 1].id : undefined,
      unread,
    };
  }

  async markRead(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
    if (count === 0) {
      throw new NotFoundException('Notification not found');
    }
  }
}
