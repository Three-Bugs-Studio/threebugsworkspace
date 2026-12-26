import type { TaskDto } from '@threebugs/types';

/** Stands for tasks that are assigned to nobody. */
export const NOBODY = 'nobody';

export interface TaskFilter {
  text: string;
  /** The id of a person, NOBODY, or empty for everyone. */
  person: string;
  labelIds: string[];
}

export const EMPTY_FILTER: TaskFilter = { text: '', person: '', labelIds: [] };

/** The same letter can be saved in two ways, such as "é" in names from a Mac. */
const simplify = (text: string) => text.normalize().toLowerCase();

/** Keeps the tasks that fit everything that is set. Of several labels, one is enough. */
export function filterTasks<T extends Pick<TaskDto, 'number' | 'title' | 'description' | 'assigneeId' | 'labels'>>(
  tasks: T[],
  { text, person, labelIds }: TaskFilter,
): T[] {
  const words = simplify(text.trim());
  return tasks.filter(
    ({ number, title, description, assigneeId, labels }) =>
      (!words || simplify(`TASK-${number}\n${title}\n${description ?? ''}`).includes(words)) &&
      (!person || (person === NOBODY ? !assigneeId : assigneeId === person)) &&
      (labelIds.length === 0 || labels?.some(({ id }) => labelIds.includes(id))),
  );
}
