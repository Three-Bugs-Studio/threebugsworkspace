import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { TaskStatus, UserRole } from '@threebugs/types';
import { env } from '../../core/env';
import { JobsService } from '../../core/jobs';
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
    private readonly jobs: JobsService,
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

    let saved = 0;
    for (const person of people) {
      const studio = studioOf.get(person.organizationId!);
      const day = reminderDay(new Date(), person.timezone ?? studio?.timezone ?? undefined);
      if (!day) continue;
      try {
        if (await this.remind(person, new Date(day), studio?.locale ?? undefined)) saved++;
      } catch (err: any) {
        // The others still get theirs.
        this.logger.error(`Reminder for user ${person.id} failed: ${err.message}`);
      }
    }
    if (saved === 0) return;
    this.logger.log(`Saved ${saved} reminders`);
    this.jobs.start();
  }

  /** Answers whether an email was saved to be sent. */
  private async remind(person: Person, today: Date, locale?: string): Promise<boolean> {
    if (person.remindedOn && person.remindedOn >= today) return false;
    // The day and the email in one step: a server that dies in between loses neither.
    return this.prisma.$transaction(async (tx) => {
      // Moving the day first makes sure that only one server saves the email.
      const { count } = await tx.user.updateMany({
        where: { id: person.id, dueReminders: true, OR: [{ remindedOn: null }, { remindedOn: { lt: today } }] },
        data: { remindedOn: today },
      });
      if (count === 0) return false;

      const { total, tasks } = await this.findDue(tx, person, today);
      if (tasks.length === 0) return false;
      const { subject, text } = writeReminder(tasks, total, today, env.FRONTEND_URL, locale);
      await this.mail.saveForLater(tx, person.email, subject, text);
      return true;
    });
  }

  /** The open tasks of this person until tomorrow. The email lists only the first ones. */
  private async findDue(db: Prisma.TransactionClient, { id, organizationId }: Person, today: Date) {
    const where: Prisma.TaskWhereInput = {
      organizationId: organizationId!,
      assigneeId: id,
      status: { not: TaskStatus.DONE },
      dueDate: { lte: new Date(today.getTime() + DAY) },
      project: RUNNING_PROJECTS,
    };
    const total = await db.task.count({ where });
    const tasks = await db.task.findMany({
      where,
      select: { title: true, dueDate: true, project: { select: { name: true } } },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
      take: MAX_LISTED,
    });
    return { total, tasks };
  }
}
