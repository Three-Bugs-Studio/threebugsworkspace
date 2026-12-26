import { TaskDto } from '@threebugs/types';

const DAY = 24 * 60 * 60 * 1000;

/** Days are whole numbers in the timeline, counted from 1970. */
export const toDay = (date: Date | string) => Math.floor(new Date(date).getTime() / DAY);
export const toDate = (day: number) => new Date(day * DAY);

/** One task with the days that its bar covers. */
export interface TimelineRow {
  task: TaskDto;
  start: number;
  end: number;
}

/** New dates of a task, such as 2026-01-31. */
export interface TaskDates {
  startDate?: string;
  dueDate?: string;
}
