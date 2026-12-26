import { Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Frequency, RecurringTaskDto, TaskPriority } from '@threebugs/types';
import { dayIn } from '@threebugs/utils';
import { PrismaService } from '../../core/prisma/prisma.service';
import { RUNNING_PROJECTS } from '../../core/prisma/visible-projects';
import { CreateRecurringTaskDto } from './dto/recurring-task.dto';
import { nextRun } from './next-run';
import { TaskChecksService } from './task-checks.service';
import { TasksService } from './tasks.service';

const CHECK_EVERY = 15 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const FIELDS = {
  id: true,
  title: true,
  frequency: true,
  assignee: { select: { id: true, name: true } },
  nextRunOn: true,
  isActive: true,
} as const;

@Injectable()
export class RecurringTasksService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RecurringTasksService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly checks: TaskChecksService,
  ) {}

  onApplicationBootstrap() {
    const check = () => this.runDue().catch((err) => this.logger.error(`Recurring tasks failed: ${err.message}`));
    this.timer = setInterval(check, CHECK_EVERY);
    void check();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async list(organizationId: string, projectId: string): Promise<RecurringTaskDto[]> {
    const templates = await this.prisma.recurringTask.findMany({
      where: { organizationId, projectId },
      orderBy: { createdAt: 'asc' },
      select: FIELDS,
    });
    return templates as unknown as RecurringTaskDto[];
  }

  async create(organizationId: string, projectId: string, creatorId: string, dto: CreateRecurringTaskDto) {
    const project = await this.prisma.project.findFirst({ where: { id: projectId, organizationId } });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    await this.checks.assertAssignable(dto.assigneeId, organizationId);
    const startOn = new Date(dto.startOn);
    const { id } = await this.prisma.recurringTask.create({
      data: {
        ...dto,
        startOn,
        nextRunOn: await this.firstRun(organizationId, dto.frequency, startOn),
        organizationId,
        projectId,
        creatorId,
      },
    });
    // It may start today.
    await this.runDue(id);
    return this.prisma.recurringTask.findUniqueOrThrow({ where: { id }, select: FIELDS });
  }

  async setActive(organizationId: string, projectId: string, id: string, isActive: boolean): Promise<void> {
    const template = await this.getOwn(organizationId, projectId, id);
    // Days that passed while it was off are not made up for.
    const first = await this.firstRun(organizationId, template.frequency as Frequency, template.startOn);
    const nextRunOn = first > template.nextRunOn ? first : template.nextRunOn;
    await this.prisma.recurringTask.update({ where: { id }, data: { isActive, nextRunOn } });
    await this.runDue(id);
  }

  async delete(organizationId: string, projectId: string, id: string): Promise<void> {
    await this.getOwn(organizationId, projectId, id);
    await this.prisma.recurringTask.delete({ where: { id } });
  }

  /** Creates the tasks that are due, or only those of one template. A closed project gets none until it is open again. */
  private async runDue(id?: string): Promise<void> {
    const templates = await this.prisma.recurringTask.findMany({
      // It can be tomorrow already in the time zone of a studio.
      where: {
        id,
        isActive: true,
        nextRunOn: { lte: new Date(Date.now() + DAY) },
        project: RUNNING_PROJECTS,
      },
      include: { project: { select: { organization: { select: { timezone: true } } } } },
    });
    for (const template of templates) {
      const { projectId, organizationId, creatorId, nextRunOn } = template;
      const today = dayIn(new Date(), template.project.organization.timezone ?? undefined);
      if (nextRunOn > new Date(today)) continue;

      const next = nextRun(template.frequency as Frequency, template.startOn, new Date(today));
      // Moving the date first makes sure that only one server creates the task.
      // shortcut: a crash right here skips one task, create it in the same transaction when that matters.
      const { count } = await this.prisma.recurringTask.updateMany({
        where: { id: template.id, nextRunOn, isActive: true },
        data: { nextRunOn: next },
      });
      if (count === 0) continue;
      try {
        await this.tasks.createTask(organizationId, projectId, creatorId, {
          title: template.title,
          description: template.description ?? undefined,
          assigneeId: template.assigneeId ?? undefined,
          priority: template.priority as TaskPriority,
          isInternal: template.isInternal,
          dueDate: today,
        });
      } catch (err: any) {
        this.logger.error(`Recurring task ${template.id} failed, it is tried again later: ${err.message}`);
        await this.prisma.recurringTask.updateMany({
          where: { id: template.id, nextRunOn: next },
          data: { nextRunOn },
        });
      }
    }
  }

  /** The first day of the rhythm that is not in the past. */
  private async firstRun(organizationId: string, frequency: Frequency, startOn: Date): Promise<Date> {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    const yesterday = new Date(new Date(dayIn(new Date(), timezone ?? undefined)).getTime() - DAY);
    return nextRun(frequency, startOn, yesterday);
  }

  private async getOwn(organizationId: string, projectId: string, id: string) {
    const template = await this.prisma.recurringTask.findFirst({ where: { id, projectId, organizationId } });
    if (!template) {
      throw new NotFoundException('Recurring task not found');
    }
    return template;
  }
}
