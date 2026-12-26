import { useMemo, useState } from 'react';
import { TaskDto } from '@threebugs/types';
import { EMPTY_FILTER, filterTasks, NOBODY } from '../filter-tasks';

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const unique = <T extends { id: string; name: string }>(items: T[]) =>
  [...new Map(items.map((item) => [item.id, item])).values()].sort(byName);

/** What is filtered on a board, and the tasks that are left. It is gone when the page is left. */
export function useTaskFilter(tasks: TaskDto[] | undefined, myId?: string) {
  const [wanted, setFilter] = useState(EMPTY_FILTER);

  // Sorted, so that the choices stay in place when a task moves.
  const labels = useMemo(() => unique(tasks?.flatMap((task) => task.labels ?? []) ?? []), [tasks]);
  const people = useMemo(() => unique(tasks?.flatMap(({ assignee }) => assignee ?? []) ?? []), [tasks]);

  // A label or person that is on no task any more cannot be switched off, so it must not filter.
  const filter = useMemo(
    () => ({
      text: wanted.text,
      person: [NOBODY, myId, ...people.map(({ id }) => id)].includes(wanted.person) ? wanted.person : '',
      labelIds: wanted.labelIds.filter((id) => labels.some((label) => label.id === id)),
    }),
    [wanted, labels, people, myId],
  );
  const visibleTasks = useMemo(() => tasks && filterTasks(tasks, filter), [tasks, filter]);

  return {
    filter,
    setFilter,
    labels,
    people,
    visibleTasks,
    isActive: Boolean(filter.text.trim() || filter.person || filter.labelIds.length > 0),
  };
}
