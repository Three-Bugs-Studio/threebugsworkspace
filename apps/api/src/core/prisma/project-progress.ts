import { ProjectProgressDto, ProjectStatus, TaskStatus, TenantContext } from '@threebugs/types';
import { PrismaService } from './prisma.service';
import { visibleTasks } from './visible-projects';

/** Projects somebody works on now come first. */
const STATUS_ORDER: string[] = [
  ProjectStatus.ACTIVE,
  ProjectStatus.PLANNED,
  ProjectStatus.ON_HOLD,
  ProjectStatus.COMPLETED,
  ProjectStatus.ARCHIVED,
];

/** Within one status the given order stays. */
export const activeFirst = <T extends { status: string }>(projects: T[]): T[] =>
  [...projects].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));

/** Counts the tasks of each project, but only those the person may see. */
export async function getProgress(
  prisma: PrismaService,
  tenant: TenantContext,
  projectIds: string[],
  today: Date,
): Promise<(projectId: string) => ProjectProgressDto> {
  const where = { ...visibleTasks(tenant), projectId: { in: projectIds } };
  const open = { ...where, status: { not: TaskStatus.DONE } };
  const [all, unfinished, late, next] = await Promise.all([
    prisma.task.groupBy({ by: ['projectId'], where, _count: true }),
    prisma.task.groupBy({ by: ['projectId'], where: open, _count: true }),
    prisma.task.groupBy({ by: ['projectId'], where: { ...open, dueDate: { lt: today } }, _count: true }),
    prisma.task.groupBy({ by: ['projectId'], where: { ...open, dueDate: { gte: today } }, _min: { dueDate: true } }),
  ]);
  const countIn = (groups: { projectId: string; _count: number }[], id: string) =>
    groups.find(({ projectId }) => projectId === id)?._count ?? 0;

  return (id) => ({
    total: countIn(all, id),
    done: countIn(all, id) - countIn(unfinished, id),
    late: countIn(late, id),
    nextDueDate: next.find(({ projectId }) => projectId === id)?._min.dueDate ?? null,
  });
}
