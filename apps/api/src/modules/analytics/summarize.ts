import { AnalyticsDto } from '@threebugs/types';

const DAY = 24 * 60 * 60 * 1000;

export interface TaskTimes {
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  dueDate: Date | null;
}

/** Every day is text like 2026-01-31, which also sorts by date. */
export function summarize(
  tasks: TaskTimes[],
  { from, to, today, toDay }: { from: string; to: string; today: string; toDay: (moment: Date) => string },
): AnalyticsDto {
  const rows = tasks.map((task) => ({
    created: toDay(task.createdAt),
    completed: task.completedAt && toDay(task.completedAt),
    // A due date is a day already, not a moment in a time zone.
    due: task.dueDate && task.dueDate.toISOString().slice(0, 10),
  }));
  const days: AnalyticsDto['days'] = [];
  for (let time = Date.parse(from); time <= Date.parse(to); time += DAY) {
    const date = new Date(time).toISOString().slice(0, 10);
    // What was finished before the first day is part of neither line.
    const known = rows.filter(({ created, completed }) => created <= date && (!completed || completed >= from));
    days.push({
      date,
      completed: rows.filter(({ completed }) => completed === date).length,
      // shortcut: a task that was done and opened again counts as open all the time. Read the history when that matters.
      open: date > today ? null : known.filter(({ completed }) => !completed || completed > date).length,
      planned: known.filter(({ due }) => !due || due > date).length,
    });
  }

  const finished = tasks.filter((_, index) => {
    const { completed } = rows[index];
    return completed && completed >= from && completed <= to;
  });
  const cycles = finished.flatMap(({ startedAt, completedAt }) =>
    startedAt && completedAt ? [(completedAt.getTime() - startedAt.getTime()) / DAY] : [],
  );
  return {
    days,
    completed: finished.length,
    averageCycleDays: cycles.length > 0 ? cycles.reduce((sum, each) => sum + each, 0) / cycles.length : null,
  };
}
