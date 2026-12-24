import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleProjects } from '../../core/prisma/visible-projects';
import { TaskDependencyService } from './task-dependency.service';
import { TasksGateway } from './tasks.gateway';
import { CreateTaskDto, UpdateTaskDto, MoveTaskDto } from './dto';
import { TaskStatus, TaskPriority, TaskDto, TenantContext } from '@threebugs/types';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dependencyService: TaskDependencyService,
    private readonly tasksGateway: TasksGateway,
  ) {}

  /**
   * Retrieves all tasks for a project ordered by column position
   */
  async getTasksByProject(projectId: string, tenant: TenantContext): Promise<TaskDto[]> {
    const tasks = await this.prisma.task.findMany({
      where: { projectId, project: visibleProjects(tenant) },
      orderBy: { position: 'asc' },
      include: {
        dependencies: {
          include: {
            dependsOnTask: true,
          },
        },
        dependents: true,
      },
    });

    return tasks as unknown as TaskDto[];
  }

  /**
   * Creates a new task in a project with position ordering and dependencies
   */
  async createTask(orgId: string, projectId: string, creatorId: string, dto: CreateTaskDto) {
    const project = await this.prisma.project.findFirst({ where: { id: projectId, organizationId: orgId } });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    const dependsOnTaskIds = [...new Set(dto.dependsOnTaskIds)];
    await this.assertTasksInProject(dependsOnTaskIds, projectId);

    const status = dto.status || TaskStatus.TODO;
    const priority = dto.priority || TaskPriority.MEDIUM;

    // Get max position in column
    const highestTask = await this.prisma.task.findFirst({
      where: { projectId, status },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    const position = highestTask ? highestTask.position + 1024 : 1024;

    const task = await this.prisma.task.create({
      data: {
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
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });

    for (const depId of dependsOnTaskIds) {
      await this.dependencyService.assertNoCircularDependency(task.id, depId);
      await this.prisma.taskDependency.create({
        data: { taskId: task.id, dependsOnTaskId: depId },
      });
    }

    const fullTask = await this.getTaskById(task.id, orgId);
    this.tasksGateway.emitTaskCreated(projectId, fullTask);
    return fullTask;
  }

  /**
   * Moves task to a new status/position on Kanban board with dependency check
   */
  async moveTask(taskId: string, orgId: string, userId: string, dto: MoveTaskDto) {
    const existing = await this.prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!existing || existing.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }

    // Verify dependencies before marking DONE
    if (dto.targetStatus === TaskStatus.DONE && existing.status !== TaskStatus.DONE) {
      await this.dependencyService.assertDependenciesCompleted(taskId, dto.targetStatus);
    }

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        status: dto.targetStatus,
        position: dto.targetPosition,
      },
    });

    this.tasksGateway.emitTaskMoved(existing.projectId, {
      taskId: updated.id,
      status: updated.status as TaskStatus,
      position: updated.position,
      updatedBy: userId,
    });

    return updated;
  }

  /**
   * Adds dependency (taskId depends on dependsOnTaskId)
   */
  async addDependency(taskId: string, dependsOnTaskId: string, orgId: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task || task.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }

    await this.assertTasksInProject([dependsOnTaskId], task.projectId);
    await this.dependencyService.assertNoCircularDependency(taskId, dependsOnTaskId);

    await this.prisma.taskDependency.create({
      data: { taskId, dependsOnTaskId },
    });

    const updatedTask = await this.getTaskById(taskId, orgId);
    this.tasksGateway.emitTaskUpdated(task.projectId, updatedTask);
    return updatedTask;
  }

  /**
   * Removes dependency link
   */
  async removeDependency(taskId: string, dependsOnTaskId: string, orgId: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task || task.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }

    await this.prisma.taskDependency.delete({
      where: {
        taskId_dependsOnTaskId: { taskId, dependsOnTaskId },
      },
    });

    const updatedTask = await this.getTaskById(taskId, orgId);
    this.tasksGateway.emitTaskUpdated(task.projectId, updatedTask);
    return updatedTask;
  }

  /**
   * Updates task details
   */
  async updateTask(taskId: string, orgId: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!existing || existing.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }

    if (dto.status && dto.status === TaskStatus.DONE && existing.status !== TaskStatus.DONE) {
      await this.dependencyService.assertDependenciesCompleted(taskId, dto.status);
    }

    await this.prisma.task.update({
      where: { id: taskId },
      data: {
        title: dto.title,
        description: dto.description,
        status: dto.status,
        priority: dto.priority,
        assigneeId: dto.assigneeId,
        dueDate: dto.dueDate !== undefined ? (dto.dueDate ? new Date(dto.dueDate) : null) : undefined,
      },
    });

    const fullTask = await this.getTaskById(taskId, orgId);
    this.tasksGateway.emitTaskUpdated(existing.projectId, fullTask);
    return fullTask;
  }

  /**
   * Deletes task
   */
  async deleteTask(taskId: string, orgId: string) {
    const existing = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!existing || existing.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }

    await this.prisma.task.delete({ where: { id: taskId } });
    this.tasksGateway.emitTaskDeleted(existing.projectId, taskId);
    return { message: 'Task deleted successfully' };
  }

  /** A dependency returns the other task in full, so it must not point outside the project. */
  private async assertTasksInProject(taskIds: string[], projectId: string) {
    const found = await this.prisma.task.count({ where: { id: { in: taskIds }, projectId } });
    if (found !== taskIds.length) {
      throw new NotFoundException('Dependency task not found in this project');
    }
  }

  private async getTaskById(taskId: string, orgId: string): Promise<TaskDto> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        dependencies: {
          include: { dependsOnTask: true },
        },
        dependents: true,
      },
    });
    if (!task || task.organizationId !== orgId) {
      throw new NotFoundException('Task not found');
    }
    return task as unknown as TaskDto;
  }
}
