import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { PrismaService } from '../../core/prisma/prisma.service';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { visibleTasks } from '../../core/prisma/visible-projects';
import { NotificationsService } from '../notifications/notifications.service';
import { TaskDependencyService } from './task-dependency.service';
import { TasksGateway } from './tasks.gateway';
import { CreateTaskDto, UpdateTaskDto, MoveTaskDto } from './dto';
import { recordTaskChanges } from './task-activity';
import { TaskChecksService } from './task-checks.service';
import { assertDateOrder, statusTimes, taskInclude } from './task-fields';
import {
  ApprovalStatus,
  NotificationType,
  TaskStatus,
  TaskPriority,
  TaskDto,
  TenantContext,
} from '@threebugs/types';

export const TASK_CREATED = 'task.created';

/** Creates, changes and deletes tasks, and tells everyone who watches the board. */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dependencyService: TaskDependencyService,
    private readonly checks: TaskChecksService,
    private readonly tasksGateway: TasksGateway,
    private readonly notifications: NotificationsService,
    private readonly eventBus: EventBusService,
  ) {}

  /**
   * Retrieves all tasks for a project ordered by column position
   */
  async getTasksByProject(projectId: string, tenant: TenantContext): Promise<TaskDto[]> {
    const tasks = await this.prisma.task.findMany({
      where: { projectId, ...visibleTasks(tenant) },
      orderBy: { position: 'asc' },
      include: taskInclude(tenant.clientId),
    });

    return tasks as unknown as TaskDto[];
  }

  /**
   * Creates a new task in a project with position ordering and dependencies
   */
  async createTask(orgId: string, projectId: string, creatorId: string, dto: CreateTaskDto) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId: orgId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    const startDate = dto.startDate ? new Date(dto.startDate) : null;
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
    assertDateOrder(startDate, dueDate);
    const dependsOnTaskIds = [...new Set(dto.dependsOnTaskIds)];
    await this.checks.assertTasksInProject(dependsOnTaskIds, projectId);

    await this.checks.assertAssignable(dto.assigneeId, orgId);
    await this.checks.assertOwnLabels(dto.labelIds, orgId);

    const status = dto.status || TaskStatus.TODO;
    const priority = dto.priority || TaskPriority.MEDIUM;

    // Get max position in column
    const highestTask = await this.prisma.task.findFirst({
      where: { projectId, status },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    const position = highestTask ? highestTask.position + 1024 : 1024;

    const task = await this.prisma.$transaction(async (tx) => {
      // Locks the project for a moment, so two new tasks never get the same number.
      const { lastTaskNumber: number } = await tx.project.update({
        where: { id: projectId },
        data: { lastTaskNumber: { increment: 1 } },
      });
      return tx.task.create({
        data: {
          number,
          title: dto.title,
          description: dto.description || null,
          status,
          priority,
          position,
          organizationId: orgId,
          workspaceId: project.workspaceId,
          projectId,
          assigneeId: dto.assigneeId || null,
          creatorId,
          isInternal: dto.isInternal,
          labels: { connect: dto.labelIds?.map((id) => ({ id })) },
          activities: { create: { actorId: creatorId, field: 'created' } },
          startDate,
          dueDate,
          ...statusTimes(status),
        },
      });
    });

    for (const depId of dependsOnTaskIds) {
      await this.dependencyService.link(task.id, depId);
    }

    const fullTask = await this.getTaskById(task.id, orgId);
    this.tasksGateway.emitTasksChanged(projectId);
    await this.notifyAssignee(fullTask, creatorId);
    this.eventBus.emit(TASK_CREATED, { task: fullTask, creatorId });
    return fullTask;
  }

  /**
   * Moves task to a new status/position on Kanban board with dependency check
   */
  async moveTask(taskId: string, orgId: string, userId: string, dto: MoveTaskDto) {
    return this.changeTask(taskId, orgId, userId, {
      status: dto.targetStatus,
      position: dto.targetPosition,
    });
  }

  /**
   * Adds dependency (taskId depends on dependsOnTaskId)
   */
  async addDependency(taskId: string, dependsOnTaskId: string, orgId: string) {
    const { projectId } = await this.getTaskById(taskId, orgId);
    await this.checks.assertTasksInProject([dependsOnTaskId], projectId);
    await this.dependencyService.link(taskId, dependsOnTaskId);
    this.tasksGateway.emitTasksChanged(projectId);
    return this.getTaskById(taskId, orgId);
  }

  /**
   * Removes dependency link
   */
  async removeDependency(taskId: string, dependsOnTaskId: string, orgId: string) {
    const { projectId } = await this.getTaskById(taskId, orgId);
    await this.dependencyService.unlink(taskId, dependsOnTaskId);
    this.tasksGateway.emitTasksChanged(projectId);
    return this.getTaskById(taskId, orgId);
  }

  /**
   * Updates task details
   */
  async updateTask(
    taskId: string,
    orgId: string,
    userId: string | null,
    { labelIds, startDate, dueDate, ...fields }: UpdateTaskDto,
  ) {
    await this.checks.assertAssignable(fields.assigneeId, orgId);
    await this.checks.assertOwnLabels(labelIds, orgId);
    return this.changeTask(taskId, orgId, userId, {
      ...fields,
      startDate: startDate && new Date(startDate),
      dueDate: dueDate && new Date(dueDate),
      labels: labelIds && { set: labelIds.map((id) => ({ id })) },
    });
  }

  private async changeTask(
    taskId: string,
    orgId: string,
    /** Empty when the system makes the change. */
    userId: string | null,
    data: Prisma.TaskUncheckedUpdateInput,
  ): Promise<TaskDto> {
    const existing = await this.getTaskById(taskId, orgId);
    if (data.status === TaskStatus.DONE && existing.status !== TaskStatus.DONE) {
      await this.dependencyService.assertDependenciesCompleted(taskId, TaskStatus.DONE);
    }

    const { startDate = existing.startDate, dueDate = existing.dueDate } = data as Pick<
      TaskDto,
      'startDate' | 'dueDate'
    >;
    assertDateOrder(startDate, dueDate);
    if (data.status && data.status !== existing.status) {
      Object.assign(data, statusTimes(data.status as TaskStatus, existing.startedAt));
    }

    const isReworded =
      (data.title !== undefined && data.title !== existing.title) ||
      (data.description !== undefined && (data.description || null) !== (existing.description || null));
    // An approval counts only for the text that the client saw, and a client cannot answer about a hidden task.
    const endedApprovals = [
      ...(isReworded ? [ApprovalStatus.APPROVED] : []),
      ...(data.isInternal ? [ApprovalStatus.REQUESTED] : []),
    ];

    const task = await this.prisma.$transaction(async (tx) => {
      if (endedApprovals.length > 0) {
        await tx.task.updateMany({
          where: { id: taskId, approval: { in: endedApprovals } },
          data: { approval: null },
        });
      }
      const updated = await tx.task.update({ where: { id: taskId }, data, include: taskInclude() });
      await recordTaskChanges(tx, existing, updated as unknown as TaskDto, userId);
      return updated as unknown as TaskDto;
    });

    this.tasksGateway.emitTasksChanged(task.projectId);
    if (userId && task.assigneeId !== existing.assigneeId) {
      await this.notifyAssignee(task, userId);
    }
    return task;
  }

  /**
   * Deletes task
   */
  async deleteTask(taskId: string, orgId: string) {
    const existing = await this.getTaskById(taskId, orgId);
    await this.prisma.task.delete({ where: { id: taskId } });
    this.tasksGateway.emitTasksChanged(existing.projectId);
    return { message: 'Task deleted successfully' };
  }

  private async notifyAssignee({ id, assigneeId }: TaskDto, actorId: string) {
    if (assigneeId) {
      await this.notifications.notify(NotificationType.ASSIGNED, [assigneeId], {
        taskId: id,
        actorId,
      });
    }
  }

  private async getTaskById(taskId: string, orgId: string): Promise<TaskDto> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: taskInclude(),
    });
    if (!task || task.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }
    return task as unknown as TaskDto;
  }
}
