import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  JwtPayload,
  NotificationType,
  TenantContext,
  TicketDetailDto,
  TicketDto,
  TicketMessageDto,
  TicketStatus,
  UserRole,
} from '@threebugs/types';
import { createFormats } from '@threebugs/utils';
import { env } from '../../core/env';
import { JobsService } from '../../core/jobs';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleProjects, visibleTickets } from '../../core/prisma/visible-projects';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage';
import { CreateTicketDto, TicketFilterDto, UpdateTicketDto } from './dto/ticket.dto';

const PERSON = { select: { id: true, name: true } } as const;
const TICKET_FIELDS = {
  id: true,
  subject: true,
  status: true,
  author: PERSON,
  assignee: PERSON,
  project: PERSON,
  createdAt: true,
  updatedAt: true,
} as const;
const MESSAGE_FIELDS = { id: true, author: PERSON, body: true, createdAt: true } as const;

const AUTO_REPLY = 'ticket-auto-reply';

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
    private readonly jobs: JobsService,
  ) {
    jobs.define<string>(AUTO_REPLY, (ticketId) => this.sendAutoReply(ticketId));
  }

  async list(tenant: TenantContext, { status, assigneeId }: TicketFilterDto): Promise<TicketDto[]> {
    // shortcut: shows the 200 tickets with the latest activity, add pages when a studio has more.
    const tickets = await this.prisma.ticket.findMany({
      where: { ...visibleTickets(tenant), status, assigneeId },
      orderBy: { updatedAt: 'desc' },
      take: 200,
      select: TICKET_FIELDS,
    });
    return tickets as unknown as TicketDto[];
  }

  async get(tenant: TenantContext, id: string): Promise<TicketDetailDto> {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, ...visibleTickets(tenant) },
      select: {
        ...TICKET_FIELDS,
        messages: { orderBy: { createdAt: 'asc' }, select: MESSAGE_FIELDS },
        screenshotId: true,
        userAgent: true,
        viewport: true,
        autoReplySentAt: true,
        autoReplyError: true,
      },
    });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    const { screenshotId, userAgent, viewport, autoReplySentAt, autoReplyError, ...rest } = ticket;
    // Whoever may open the ticket may see its picture, so the check for clients is already done.
    const screenshotUrl = screenshotId && (await this.storage.getDownloadUrl(screenshotId, tenant.organizationId));
    return {
      ...rest,
      ...(screenshotUrl && { screenshotUrl }),
      ...(!tenant.clientId && { details: { userAgent, viewport, autoReplySentAt, autoReplyError } }),
    } as unknown as TicketDetailDto;
  }

  async create(tenant: TenantContext, authorId: string, dto: CreateTicketDto, userAgent?: string): Promise<TicketDto> {
    const { body, projectId, ...data } = dto;
    if (projectId && !(await this.prisma.project.count({ where: { id: projectId, ...visibleProjects(tenant) } }))) {
      throw new NotFoundException('Project not found');
    }
    const ticket = await this.prisma.ticket.create({
      data: {
        ...data,
        projectId,
        organizationId: tenant.organizationId,
        authorId,
        userAgent: userAgent?.slice(0, 500),
        messages: { create: { authorId, body } },
      },
      select: TICKET_FIELDS,
    });
    await this.notifications.notify(NotificationType.TICKET_OPENED, await this.findManagers(tenant), {
      ticketId: ticket.id,
      actorId: authorId,
    });
    await this.jobs.add(AUTO_REPLY, [ticket.id]);
    return ticket as unknown as TicketDto;
  }

  async update(tenant: TenantContext, user: JwtPayload, id: string, dto: UpdateTicketDto): Promise<void> {
    const ticket = await this.getOwn(tenant, id);
    if (dto.assigneeId !== undefined && tenant.clientId) {
      throw new ForbiddenException('Only the studio can assign a ticket');
    }
    if (dto.assigneeId) {
      const onTeam = await this.prisma.user.count({
        where: { id: dto.assigneeId, organizationId: tenant.organizationId, role: { not: UserRole.CLIENT } },
      });
      if (!onTeam) {
        throw new BadRequestException('A ticket can only be assigned to someone on the team');
      }
    }
    await this.prisma.ticket.update({ where: { id }, data: { status: dto.status, assigneeId: dto.assigneeId } });

    const isNewStatus = dto.status !== undefined && dto.status !== ticket.status;
    const isNewAssignee = dto.assigneeId && dto.assigneeId !== ticket.assigneeId;
    const assigneeId = dto.assigneeId === undefined ? ticket.assigneeId : dto.assigneeId;
    const recipients = [
      ...(isNewStatus ? [ticket.authorId, assigneeId] : []),
      ...(isNewAssignee ? [dto.assigneeId] : []),
    ].filter((each): each is string => Boolean(each));
    await this.notifications.notify(NotificationType.TICKET_UPDATED, [...new Set(recipients)], {
      ticketId: id,
      actorId: user.sub,
    });
  }

  async reply(tenant: TenantContext, authorId: string, id: string, body: string): Promise<TicketMessageDto> {
    const ticket = await this.getOwn(tenant, id);
    const [message] = await this.prisma.$transaction([
      this.prisma.ticketMessage.create({ data: { ticketId: id, authorId, body }, select: MESSAGE_FIELDS }),
      // Also moves the ticket to the top of the list. An answer from its author means that it is not solved.
      this.prisma.ticket.update({
        where: { id },
        data: { updatedAt: new Date(), ...(authorId === ticket.authorId && { status: TicketStatus.OPEN }) },
      }),
    ]);
    const team = ticket.assigneeId ? [ticket.assigneeId] : await this.findManagers(tenant);
    await this.notifications.notify(
      NotificationType.TICKET_UPDATED,
      authorId === ticket.authorId ? team : [ticket.authorId],
      { ticketId: id, actorId: authorId },
    );
    return message as unknown as TicketMessageDto;
  }

  async addScreenshot(tenant: TenantContext, userId: string, id: string, image: Buffer): Promise<void> {
    const ticket = await this.getOwn(tenant, id);
    if (ticket.authorId !== userId) {
      throw new ForbiddenException('Only the author can add a picture');
    }
    if (ticket.screenshotId) {
      throw new ConflictException('This ticket already has a picture');
    }
    const { id: screenshotId } = await this.storage.storeJpeg(tenant.organizationId, userId, 'screenshot.jpg', image);
    await this.prisma.ticket.update({ where: { id }, data: { screenshotId } });
  }

  private async getOwn(tenant: TenantContext, id: string) {
    const ticket = await this.prisma.ticket.findFirst({ where: { id, ...visibleTickets(tenant) } });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  private async findManagers({ organizationId }: TenantContext): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: { organizationId, role: { in: [UserRole.OWNER, UserRole.ADMIN] } },
      select: { id: true },
    });
    return users.map(({ id }) => id);
  }

  private async sendAutoReply(id: string): Promise<void> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: { author: true, organization: true },
    });
    // It can be deleted before the email goes out.
    if (!ticket) return;
    const { author, organization, subject, createdAt } = ticket;
    const { locale, currency } = organization;
    // The server does not know the time zone of the device, so it names the one it used.
    const timeZone = author.timezone ?? organization.timezone ?? 'UTC';
    const sentAt = createFormats({ locale, currency, timeZone }).dateTime(createdAt);
    try {
      await this.mail.send(
        author.email,
        `We received your message: ${subject}`,
        `Hello ${author.name},\n\n${organization.name} received your message "${subject}" on ${sentAt} (${timeZone}).\n\nRead it and see the answer here:\n${env.FRONTEND_URL}/tickets/${id}\n`,
      );
      await this.recordAutoReply(id, { autoReplySentAt: new Date(), autoReplyError: null });
    } catch (err: any) {
      await this.recordAutoReply(id, { autoReplyError: String(err.message).slice(0, 300) });
      // So that it is tried again.
      throw err;
    }
  }

  /** Raw, because Prisma would also move updatedAt, and an email is no activity. */
  private async recordAutoReply(id: string, data: { autoReplySentAt?: Date; autoReplyError: string | null }) {
    await this.prisma
      .$executeRaw`UPDATE "tb_tickets" SET "autoReplySentAt" = ${data.autoReplySentAt ?? null}, "autoReplyError" = ${data.autoReplyError ?? null} WHERE "id" = ${id}`;
  }
}
