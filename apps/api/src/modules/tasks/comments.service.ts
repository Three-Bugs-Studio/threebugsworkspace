import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  JwtPayload,
  NotificationType,
  ProjectPersonDto,
  TaskActivityDto,
  TaskCommentDto,
  TenantContext,
  UserRole,
} from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { visibleProjects, visibleTasks } from '../../core/prisma/visible-projects';
import { NotificationsService } from '../notifications/notifications.service';
import { findMentions } from './mentions';
import { TasksGateway } from './tasks.gateway';

export const COMMENT_CREATED = 'comment.created';

const PERSON = { select: { id: true, name: true } } as const;
const COMMENT_FIELDS = {
  id: true,
  author: PERSON,
  githubAuthor: true,
  body: true,
  editedAt: true,
  deletedAt: true,
  createdAt: true,
} as const;

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly tasksGateway: TasksGateway,
    private readonly eventBus: EventBusService,
  ) {}

  /** Everyone who can open the project: the team and its clients. */
  async listPeople(projectId: string, tenant: TenantContext): Promise<ProjectPersonDto[]> {
    const project = await this.prisma.project.count({ where: { id: projectId, ...visibleProjects(tenant) } });
    if (project === 0) {
      throw new NotFoundException('Project not found');
    }
    return this.findPeople(projectId, tenant.organizationId);
  }

  async listComments(projectId: string, taskId: string, tenant: TenantContext): Promise<TaskCommentDto[]> {
    await this.getTask(projectId, taskId, tenant);
    const comments = await this.prisma.taskComment.findMany({
      // Developers on GitHub do not write for clients.
      where: { taskId, ...(tenant.clientId && { githubId: null }) },
      orderBy: { createdAt: 'asc' },
      select: COMMENT_FIELDS,
    });
    return comments.map((comment) => ({
      ...comment,
      body: comment.deletedAt ? '' : comment.body,
    })) as unknown as TaskCommentDto[];
  }

  async addComment(projectId: string, taskId: string, tenant: TenantContext, authorId: string, body: string) {
    const task = await this.getTask(projectId, taskId, tenant);
    const comment = await this.prisma.taskComment.create({
      data: { taskId, authorId, body },
      select: COMMENT_FIELDS,
    });
    this.tasksGateway.emitTasksChanged(projectId);

    const people = await this.findPeople(projectId, tenant.organizationId, task.isInternal);
    const mentioned = findMentions(body, people).map(({ id }) => id);
    const followers = people
      .map(({ id }) => id)
      .filter((id) => (id === task.assigneeId || id === task.creatorId) && !mentioned.includes(id));
    await this.notifications.notify(NotificationType.MENTIONED, mentioned, { taskId, actorId: authorId });
    await this.notifications.notify(NotificationType.COMMENTED, followers, { taskId, actorId: authorId });
    if (!tenant.clientId) this.eventBus.emit(COMMENT_CREATED, { taskId, author: comment.author?.name, body });
    return comment;
  }

  async editComment(
    projectId: string,
    taskId: string,
    commentId: string,
    tenant: TenantContext,
    userId: string,
    body: string,
  ) {
    const task = await this.getTask(projectId, taskId, tenant);
    const comment = await this.getComment(taskId, commentId);
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own comments');
    }
    const updated = await this.prisma.taskComment.update({
      where: { id: commentId },
      data: { body, editedAt: new Date() },
      select: COMMENT_FIELDS,
    });
    this.tasksGateway.emitTasksChanged(projectId);

    const people = await this.findPeople(projectId, tenant.organizationId, task.isInternal);
    const already = findMentions(comment.body, people);
    const added = findMentions(body, people).filter((person) => !already.includes(person));
    await this.notifications.notify(
      NotificationType.MENTIONED,
      added.map(({ id }) => id),
      { taskId, actorId: userId },
    );
    return updated;
  }

  async deleteComment(projectId: string, taskId: string, commentId: string, tenant: TenantContext, user: JwtPayload) {
    await this.getTask(projectId, taskId, tenant);
    const comment = await this.getComment(taskId, commentId);
    if (comment.authorId !== user.sub && user.role !== UserRole.OWNER && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.prisma.taskComment.update({ where: { id: commentId }, data: { deletedAt: new Date() } });
    this.tasksGateway.emitTasksChanged(projectId);
  }

  async listActivity(projectId: string, taskId: string, tenant: TenantContext): Promise<TaskActivityDto[]> {
    await this.getTask(projectId, taskId, tenant);
    // shortcut: shows the last 200 changes of a task, add pages when a task has more.
    const activity = await this.prisma.taskActivity.findMany({
      // Entries with a link, and notes, are about the work on the code.
      where: { taskId, ...(tenant.clientId && { url: null, field: { not: 'note' } }) },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, actor: PERSON, field: true, from: true, to: true, url: true, createdAt: true },
    });
    return activity as unknown as TaskActivityDto[];
  }

  private async getTask(projectId: string, taskId: string, tenant: TenantContext) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, projectId, ...visibleTasks(tenant) } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    return task;
  }

  private async getComment(taskId: string, commentId: string) {
    const comment = await this.prisma.taskComment.findFirst({ where: { id: commentId, taskId, deletedAt: null } });
    if (!comment) {
      throw new NotFoundException('Comment not found');
    }
    return comment;
  }

  private async findPeople(projectId: string, organizationId: string, teamOnly = false): Promise<ProjectPersonDto[]> {
    const people = await this.prisma.user.findMany({
      where: {
        organizationId,
        OR: [{ role: { not: UserRole.CLIENT } }, ...(teamOnly ? [] : [{ clientProjects: { some: { projectId } } }])],
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, role: true },
    });
    return people as unknown as ProjectPersonDto[];
  }
}
