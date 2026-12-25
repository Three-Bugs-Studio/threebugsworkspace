import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationPageDto, NotificationType, TenantContext } from '@threebugs/types';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { env } from '../../core/env';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleTasks } from '../../core/prisma/visible-projects';

export const NOTIFICATION_CREATED = 'notification.created';
const PAGE_SIZE = 20;
const EMAIL_TEXT: Record<NotificationType, string> = {
  [NotificationType.ASSIGNED]: 'assigned you to',
  [NotificationType.COMMENTED]: 'commented on',
  [NotificationType.MENTIONED]: 'mentioned you in',
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly mail: MailService,
  ) {}

  /** Nobody is told about their own actions, or about what they switched off. */
  async notify(type: NotificationType, userIds: string[], about: { taskId: string; actorId: string }): Promise<void> {
    const ids = userIds.filter((id) => id !== about.actorId);
    if (ids.length === 0) return;
    try {
      const people = await this.prisma.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, email: true, mutedNotifications: true, emailNotifications: true },
      });
      const inApp = people.filter((person) => !person.mutedNotifications.includes(type));
      await this.prisma.notification.createMany({ data: inApp.map(({ id }) => ({ userId: id, type, ...about })) });
      inApp.forEach(({ id }) => this.eventBus.emit(NOTIFICATION_CREATED, id));

      const byEmail = people.filter((person) => person.emailNotifications.includes(type));
      if (byEmail.length > 0) await this.sendEmails(type, byEmail, about);
    } catch (err: any) {
      // The change itself is already saved, so it must not look like it failed.
      this.logger.error(`Could not notify about task ${about.taskId}: ${err.message}`);
    }
  }

  /** Does not wait for the mail server, so a slow one does not slow down the change. */
  private async sendEmails(type: NotificationType, to: { email: string }[], about: { taskId: string; actorId: string }) {
    const [task, actor] = await Promise.all([
      this.prisma.task.findUniqueOrThrow({ where: { id: about.taskId }, select: { title: true, projectId: true } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: about.actorId }, select: { name: true } }),
    ]);
    const subject = `${actor.name} ${EMAIL_TEXT[type]} "${task.title}"`;
    const text = `${subject}\n\nOpen the task:\n${env.FRONTEND_URL}/projects/${task.projectId}?task=${about.taskId}\n\nYou can switch these emails off in your settings:\n${env.FRONTEND_URL}/settings\n`;
    for (const { email } of to) {
      this.mail
        .send(email, subject, text)
        .catch((err) => this.logger.error(`Could not email about task ${about.taskId}: ${err.message}`));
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
