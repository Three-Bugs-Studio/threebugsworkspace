import { Prisma } from '@threebugs/database';
import { TaskDto } from '@threebugs/types';

type TaskSnapshot = Pick<
  TaskDto,
  'title' | 'description' | 'status' | 'priority' | 'assignee' | 'startDate' | 'dueDate' | 'isInternal' | 'labels' | 'approval'
>;

const toDay = (date?: Date | null) => (date ? new Date(date).toISOString().slice(0, 10) : null);

/** The texts shown in the history. The description is compared, but its text is not repeated there. */
const describe = (task: TaskSnapshot): Record<string, string | null> => ({
  title: task.title,
  description: task.description || null,
  status: task.status,
  priority: task.priority,
  assignee: task.assignee?.name ?? null,
  startDate: toDay(task.startDate),
  dueDate: toDay(task.dueDate),
  visibility: task.isInternal ? 'internal' : 'visible to clients',
  approval: task.approval ?? null,
  labels: task.labels?.map(({ name }) => name).sort().join(', ') || null,
});

export function taskChanges(before: TaskSnapshot, after: TaskSnapshot) {
  const [from, to] = [describe(before), describe(after)];
  return Object.keys(to)
    .filter((field) => from[field] !== to[field])
    .map((field) => (field === 'description' ? { field } : { field, from: from[field], to: to[field] }));
}

export async function recordTaskChanges(
  tx: Prisma.TransactionClient,
  before: TaskSnapshot & { id: string },
  after: TaskSnapshot,
  actorId: string | null,
) {
  const changes = taskChanges(before, after);
  if (changes.length > 0) {
    await tx.taskActivity.createMany({ data: changes.map((change) => ({ ...change, taskId: before.id, actorId })) });
  }
}
