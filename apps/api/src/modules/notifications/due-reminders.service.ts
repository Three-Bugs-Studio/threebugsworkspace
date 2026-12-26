import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { TaskStatus, UserRole } from '@threebugs/types';
import { env } from '../../core/env';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { RUNNING_PROJECTS } from '../../core/prisma/visible-projects';
import { DAY, MAX_LISTED, reminderDay, writeReminder } from './due-tasks';

const CHECK_EVERY = 15 * 60 * 1000;
const PERSON = { id: true, email: true, organizationId: true, timezone: true, remindedOn: true } as const;

type Person = Prisma.UserGetPayload<{ select: typeof PERSON }>;

/** Sends everyone on a team one email a day with their own work that is due. */
@Injectable()
export class DueRemindersService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(DueRemindersService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  onApplicationBootstrap() {
    const check = () => this.remindAll().catch((err) => this.logger.error(`Reminders failed: ${err.message}`));
    this.timer = setInterval(check, CHECK_EVERY);
    void check();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async remindAll(): Promise<void> {
    const people = await this.prisma.user.findMany({
      where: { dueReminders: true, organizationId: { not: null }, role: { not: UserRole.CLIENT } },
      select: PERSON,
    });
    const studios = await this.prisma.organization.findMany({ select: { id: true, timezone: true, locale: true } });
    const studioOf = new Map(studios.map((studio) => [studio.id, studio]));

    let sent = 0;
    for (const person of people) {
      const studio = studioOf.get(person.organizationId!);
      const day = reminderDay(new Date(), person.timezone ?? studio?.timezone ?? undefined);
      if (!day) continue;
      try {
        if (await this.remind(person, new Date(day), studio?.locale ?? undefined)) sent++;
      } catch (err: any) {
        // The others still get theirs.
        this.logger.error(`Reminder for user ${person.id} failed: ${err.message}`);
      }
    }
    if (sent > 0) this.logger.log(`Sent ${sent} reminders`);
  }

  /** Answers whether an email was sent. */
  private async remind({ id, email, organizationId, remindedOn }: Person, today: Date, locale?: string) {
    if (remindedOn && remindedOn >= today) return false;
    // Saving the day first makes sure that only one server sends the email. One that fails is not sent again.
    const { count } = await this.prisma.user.updateMany({
      where: { id, dueReminders: true, OR: [{ remindedOn: null }, { remindedOn: { lt: today } }] },
      data: { remindedOn: today },
    });
    if (count === 0) return false;

    const where: Prisma.TaskWhereInput = {
      organizationId: organizationId!,
      assigneeId: id,
      status: { not: TaskStatus.DONE },
      dueDate: { lte: new Date(today.getTime() + DAY) },
      project: RUNNING_PROJECTS,
    };
    const [total, tasks] = await Promise.all([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        select: { title: true, dueDate: true, project: { select: { name: true } } },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        take: MAX_LISTED,
      }),
    ]);
    if (tasks.length === 0) return false;

    const { subject, text } = writeReminder(tasks, total, today, env.FRONTEND_URL, locale);
    await this.mail.send(email, subject, text);
    return true;
  }
}
