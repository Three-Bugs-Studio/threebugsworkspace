import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationPageDto, NotificationType, TenantContext } from '@threebugs/types';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { env } from '../../core/env';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleTasks, visibleTickets } from '../../core/prisma/visible-projects';

export const NOTIFICATION_CREATED = 'notification.created';
const PAGE_SIZE = 20;
const EMAIL_TEXT: Record<NotificationType, string> = {
  [NotificationType.ASSIGNED]: 'assigned you to',
  [NotificationType.COMMENTED]: 'commented on',
  [NotificationType.MENTIONED]: 'mentioned you in',
  [NotificationType.TICKET_OPENED]: 'opened the ticket',
  [NotificationType.TICKET_UPDATED]: 'updated the ticket',
  [NotificationType.IDEA_UPDATED]: 'updated the idea',
  [NotificationType.APPROVAL_REQUESTED]: 'asks you to approve',
  [NotificationType.APPROVAL_GIVEN]: 'approved',
  [NotificationType.CHANGES_REQUESTED]: 'asked for changes to',
};

type Subject = { taskId: string } | { ticketId: string } | { ideaId: string };
type About = Subject & { actorId: string };

const SUBJECT = {
  task: { select: { id: true, title: true, projectId: true } },
  ticket: { select: { id: true, subject: true } },
  idea: { select: { title: true } },
} as const;

/** The title of what a notification is about, and where the website shows it. */
function describe(about: {
  task: { id: string; title: string; projectId: string } | null;
  ticket: { id: string; subject: string } | null;
  idea: { title: string } | null;
}): { title: string; path: string } {
  if (about.task) return { title: about.task.title, path: `/projects/${about.task.projectId}?task=${about.task.id}` };
  if (about.ticket) return { title: about.ticket.subject, path: `/tickets/${about.ticket.id}` };
  return { title: about.idea?.title ?? '', path: '/ideas' };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
    private readonly mail: MailService,
  ) {}

  /** Nobody is told about their own actions, or about what they switched off. */
  async notify(type: NotificationType, userIds: string[], about: About): Promise<void> {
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
      this.logger.error(`Could not notify about ${JSON.stringify(about)}: ${err.message}`);
    }
  }

  /** Does not wait for the mail server, so a slow one does not slow down the change. */
  private async sendEmails(type: NotificationType, to: { email: string }[], { actorId, ...about }: About) {
    const id = Object.values(about)[0];
    const [task, ticket, idea, actor] = await Promise.all([
      'taskId' in about ? this.prisma.task.findUnique({ where: { id }, ...SUBJECT.task }) : null,
      'ticketId' in about ? this.prisma.ticket.findUnique({ where: { id }, ...SUBJECT.ticket }) : null,
      'ideaId' in about ? this.prisma.idea.findUnique({ where: { id }, ...SUBJECT.idea }) : null,
      this.prisma.user.findUniqueOrThrow({ where: { id: actorId }, select: { name: true } }),
    ]);
    const { title, path } = describe({ task, ticket, idea });
    const subject = `${actor.name} ${EMAIL_TEXT[type]} "${title}"`;
    const text = `${subject}\n\nOpen it here:\n${env.FRONTEND_URL}${path}\n\nYou can switch these emails off in your settings:\n${env.FRONTEND_URL}/settings?tab=notifications\n`;
    for (const { email } of to) {
      this.mail
        .send(email, subject, text)
        .catch((err) => this.logger.error(`Could not email about ${JSON.stringify(about)}: ${err.message}`));
    }
  }

  async list(userId: string, tenant: TenantContext, cursor?: string): Promise<NotificationPageDto> {
    // Checked when reading, because the access may have been taken away since.
    const where = {
      userId,
      OR: [
        { task: visibleTasks(tenant) },
        { ticket: visibleTickets(tenant) },
        { idea: { organizationId: tenant.organizationId } },
      ],
    };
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
          ...SUBJECT,
        },
      }),
      this.prisma.notification.count({ where: { ...where, readAt: null } }),
    ]);
    const data = rows.slice(0, PAGE_SIZE);
    return {
      data: data.map(({ task, ticket, idea, ...row }) => ({
        ...row,
        ...describe({ task, ticket, idea }),
      })) as unknown as NotificationPageDto['data'],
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
