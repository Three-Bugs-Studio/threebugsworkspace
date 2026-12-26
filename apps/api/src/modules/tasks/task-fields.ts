import { BadRequestException } from '@nestjs/common';
import { TaskStatus } from '@threebugs/types';
import { LABEL_FIELDS } from './labels.service';

/** A client must not learn about an internal task through the tasks that depend on it. */
export const taskInclude = (clientId?: string) => ({
  dependencies: {
    where: clientId ? { dependsOnTask: { isInternal: false } } : {},
    include: { dependsOnTask: true },
  },
  dependents: { where: clientId ? { task: { isInternal: false } } : {} },
  assignee: { select: { id: true, name: true } },
  labels: { select: LABEL_FIELDS, orderBy: { name: 'asc' as const } },
});

/** The times that the analytics are made of. A task that jumps straight to done has no start, so it has no duration. */
export const statusTimes = (status: TaskStatus, startedAt?: Date | null) => ({
  completedAt: status === TaskStatus.DONE ? new Date() : null,
  startedAt:
    startedAt ??
    (status === TaskStatus.IN_PROGRESS || status === TaskStatus.IN_REVIEW ? new Date() : null),
});

export function assertDateOrder(start?: Date | null, due?: Date | null) {
  if (start && due && start > due) {
    throw new BadRequestException('The start date must not be after the due date');
  }
}
