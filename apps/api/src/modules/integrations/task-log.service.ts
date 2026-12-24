import { HttpException, Injectable } from '@nestjs/common';
import { TaskStatus } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { TasksGateway } from '../tasks/tasks.gateway';
import { TasksService } from '../tasks/tasks.service';

export interface ConnectedProject {
  id: string;
  organizationId: string;
}

/** Writes what happened in other services into the history of the tasks it belongs to. */
@Injectable()
export class TaskLogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly gateway: TasksGateway,
  ) {}

  async findByNumbers(project: ConnectedProject, numbers: number[]) {
    if (numbers.length === 0) return [];
    return this.prisma.task.findMany({
      where: { projectId: project.id, number: { in: numbers } },
      select: { id: true, number: true, status: true },
    });
  }

  /** Returns false when the entry is already there, because services repeat an event that they are unsure about. */
  async add(project: ConnectedProject, taskId: string, field: string, to: string, url?: string): Promise<boolean> {
    // These addresses become links, so nothing like javascript: may get in.
    const safeUrl = url && /^https:\/\//i.test(url) ? url : null;
    const entry = { taskId, field, to: to.slice(0, 300), url: safeUrl };
    if (safeUrl && (await this.prisma.taskActivity.count({ where: entry })) > 0) return false;
    await this.prisma.taskActivity.create({ data: entry });
    this.gateway.emitTasksChanged(project.id);
    return true;
  }

  async setStatus(project: ConnectedProject, task: { id: string; status: string }, status: TaskStatus) {
    if (task.status === status) return;
    try {
      await this.tasks.updateTask(task.id, project.organizationId, null, { status });
    } catch (err) {
      if (!(err instanceof HttpException)) throw err;
      // Such as a task that still waits for another one.
      await this.add(project, task.id, 'note', `Could not be moved: ${err.message}`);
    }
  }
}
