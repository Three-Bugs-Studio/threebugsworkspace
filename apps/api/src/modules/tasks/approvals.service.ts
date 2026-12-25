import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { ApprovalStatus, NotificationType, TenantContext, UserRole } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleTasks } from '../../core/prisma/visible-projects';
import { NotificationsService } from '../notifications/notifications.service';
import { AnswerApprovalDto } from './dto';
import { TasksGateway } from './tasks.gateway';

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly tasksGateway: TasksGateway,
  ) {}

  async request(projectId: string, taskId: string, tenant: TenantContext, actorId: string) {
    const task = await this.getTask(projectId, taskId, tenant);
    if (task.isInternal) {
      throw new BadRequestException('Clients cannot see an internal task. Make it visible first.');
    }
    const clients = await this.prisma.user.findMany({
      where: { organizationId: tenant.organizationId, role: UserRole.CLIENT, clientProjects: { some: { projectId } } },
      select: { id: true },
    });
    if (clients.length === 0) {
      throw new BadRequestException('No client can open this project yet. Invite one on the People page first.');
    }
    if (task.approval === ApprovalStatus.REQUESTED || task.approval === ApprovalStatus.APPROVED) {
      throw new ConflictException('The client was already asked');
    }
    await this.change(task, ApprovalStatus.REQUESTED, actorId, { isInternal: false });
    await this.notifications.notify(
      NotificationType.APPROVAL_REQUESTED,
      clients.map(({ id }) => id),
      { taskId, actorId },
    );
  }

  async withdraw(projectId: string, taskId: string, tenant: TenantContext, actorId: string) {
    const task = await this.getTask(projectId, taskId, tenant);
    this.assertRequested(task.approval);
    await this.change(task, null, actorId);
  }

  async answer(projectId: string, taskId: string, tenant: TenantContext, actorId: string, dto: AnswerApprovalDto) {
    const task = await this.getTask(projectId, taskId, tenant);
    this.assertRequested(task.approval);
    await this.change(
      task,
      dto.approved ? ApprovalStatus.APPROVED : ApprovalStatus.CHANGES_REQUESTED,
      actorId,
      { updatedAt: new Date(dto.updatedAt), isInternal: false },
      dto.approved ? undefined : dto.comment,
    );

    const request = await this.prisma.taskActivity.findFirst({
      where: { taskId, field: 'approval', to: ApprovalStatus.REQUESTED },
      orderBy: { createdAt: 'desc' },
    });
    const followers = [request?.actorId, task.assigneeId, task.creatorId].filter((id): id is string => Boolean(id));
    // Without people who have left the team since.
    const team = await this.prisma.user.findMany({
      where: { id: { in: followers }, organizationId: tenant.organizationId, role: { not: UserRole.CLIENT } },
      select: { id: true },
    });
    await this.notifications.notify(
      dto.approved ? NotificationType.APPROVAL_GIVEN : NotificationType.CHANGES_REQUESTED,
      team.map(({ id }) => id),
      { taskId, actorId },
    );
  }

  /** Changes nothing when somebody else was faster. */
  private async change(
    { id, projectId, approval: from }: { id: string; projectId: string; approval: string | null },
    to: ApprovalStatus | null,
    actorId: string,
    onlyIf: Prisma.TaskWhereInput = {},
    comment?: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({
        where: { ...onlyIf, id, approval: from as ApprovalStatus | null },
        data: { approval: to },
      });
      if (count === 0) {
        throw new ConflictException('This task has just changed. Please look at it again.');
      }
      await tx.taskActivity.create({ data: { taskId: id, actorId, field: 'approval', from, to } });
      if (comment) await tx.taskComment.create({ data: { taskId: id, authorId: actorId, body: comment } });
    });
    this.tasksGateway.emitTasksChanged(projectId);
  }

  private assertRequested(approval: string | null) {
    if (approval !== ApprovalStatus.REQUESTED) {
      throw new ConflictException('This task is not waiting for an approval');
    }
  }

  private async getTask(projectId: string, taskId: string, tenant: TenantContext) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, projectId, ...visibleTasks(tenant) } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    return task;
  }
}
