import { Injectable } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { ApprovalStatus, DashboardDto, JwtPayload, ProjectStatus, TaskStatus, TenantContext, UserRole } from '@threebugs/types';
import { dayIn } from '@threebugs/utils';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleProjects, visibleTasks } from '../../core/prisma/visible-projects';

/** Projects somebody works on now come first. */
const STATUS_ORDER: string[] = [
  ProjectStatus.ACTIVE,
  ProjectStatus.PLANNED,
  ProjectStatus.ON_HOLD,
  ProjectStatus.COMPLETED,
  ProjectStatus.ARCHIVED,
];

const RUNNING: Prisma.ProjectWhereInput = { status: { notIn: [ProjectStatus.COMPLETED, ProjectStatus.ARCHIVED] } };

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(tenant: TenantContext, user: JwtPayload): Promise<DashboardDto> {
    const { organizationId } = tenant;
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    // A due date is a day, saved as its midnight in UTC.
    const day = dayIn(new Date(), timezone ?? undefined);
    const today = new Date(day);
    const isManager = user.role === UserRole.OWNER || user.role === UserRole.ADMIN;

    const waitingFor: Prisma.TaskWhereInput = {
      AND: [
        visibleTasks(tenant),
        tenant.clientId
          ? { approval: ApprovalStatus.REQUESTED }
          : {
              project: RUNNING,
              AND: [
                {
                  OR: [
                    // Also when the task was already done.
                    { approval: ApprovalStatus.CHANGES_REQUESTED },
                    { dueDate: { lt: today }, status: { not: TaskStatus.DONE } },
                  ],
                },
                // Owners and admins look after everything, members after their own work and what nobody has.
                isManager ? {} : { OR: [{ assigneeId: user.sub }, { assigneeId: null }] },
              ],
            },
      ],
      organizationId,
    };

    const running: Prisma.TaskWhereInput = { AND: [visibleTasks(tenant), { project: RUNNING }], organizationId };

    const [waiting, waitingTotal, projects, counts, due, steps] = await Promise.all([
      this.prisma.task.findMany({
        where: waitingFor,
        select: {
          id: true,
          title: true,
          status: true,
          approval: true,
          dueDate: true,
          assignee: { select: { id: true, name: true } },
          project: { select: { id: true, name: true } },
        },
        // Changes a client wants come first, because that is the last value of the enum. Then the oldest due date.
        orderBy: [
          { approval: { sort: 'desc', nulls: 'last' } },
          { dueDate: { sort: 'asc', nulls: 'last' } },
          { id: 'asc' },
        ],
        take: 50,
      }),
      this.prisma.task.count({ where: waitingFor }),
      this.getProjects(tenant, today),
      this.prisma.task.groupBy({ by: ['status'], where: running, _count: true }),
      this.prisma.task.findMany({
        where: { ...running, dueDate: { not: null }, status: { not: TaskStatus.DONE } },
        select: { id: true, title: true, dueDate: true, project: { select: { id: true, name: true } } },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        // shortcut: the calendar shows the first 500, ask for one month at a time when a studio has more.
        take: 500,
      }),
      isManager ? this.getSteps(organizationId) : null,
    ]);

    const countOf = (status: TaskStatus) => counts.find((each) => each.status === status)?._count ?? 0;

    return {
      today: day,
      waiting: waiting.map(({ status, ...task }) => ({
        ...task,
        approval: task.approval as ApprovalStatus | null,
        isLate: status !== TaskStatus.DONE && task.dueDate !== null && task.dueDate < today,
      })),
      waitingTotal,
      projects,
      taskCounts: {
        [TaskStatus.TODO]: countOf(TaskStatus.TODO),
        [TaskStatus.IN_PROGRESS]: countOf(TaskStatus.IN_PROGRESS),
        [TaskStatus.IN_REVIEW]: countOf(TaskStatus.IN_REVIEW),
        [TaskStatus.DONE]: countOf(TaskStatus.DONE),
      },
      due: due.flatMap(({ dueDate, ...task }) => (dueDate ? [{ ...task, dueDate }] : [])),
      steps,
    };
  }

  private async getProjects(tenant: TenantContext, today: Date): Promise<DashboardDto['projects']> {
    const all = await this.prisma.project.findMany({
      where: visibleProjects(tenant),
      select: { id: true, name: true, description: true, status: true },
      orderBy: { createdAt: 'desc' },
    });
    // Sorting keeps the newest first within a status.
    const first = all.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)).slice(0, 3);
    const tasks = await this.prisma.task.findMany({
      where: { ...visibleTasks(tenant), projectId: { in: first.map(({ id }) => id) } },
      select: { projectId: true, status: true, dueDate: true },
    });
    return first.map((project) => {
      const own = tasks.filter(({ projectId }) => projectId === project.id);
      const open = own.filter(({ status }) => status !== TaskStatus.DONE);
      const dates = open.flatMap(({ dueDate }) => (dueDate ? [dueDate.getTime()] : []));
      const next = dates.filter((date) => date >= today.getTime());
      return {
        ...project,
        status: project.status as ProjectStatus,
        progress: {
          total: own.length,
          done: own.length - open.length,
          late: dates.length - next.length,
          nextDueDate: next.length > 0 ? new Date(Math.min(...next)) : null,
        },
      };
    });
  }

  private async getSteps(organizationId: string) {
    const [project, task, client, invitation] = await Promise.all([
      this.prisma.project.findFirst({ where: { organizationId }, select: { id: true } }),
      this.prisma.task.findFirst({ where: { organizationId }, select: { id: true } }),
      this.prisma.user.findFirst({ where: { organizationId, role: UserRole.CLIENT }, select: { id: true } }),
      this.prisma.organizationInvitation.findFirst({
        where: { organizationId, role: UserRole.CLIENT, status: 'PENDING', expiresAt: { gt: new Date() } },
        select: { id: true },
      }),
    ]);
    return { project: Boolean(project), task: Boolean(task), client: Boolean(client ?? invitation) };
  }
}
