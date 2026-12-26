import { createFormats, dayIn } from '@threebugs/utils';

export const DAY = 24 * 60 * 60 * 1000;
export const MAX_LISTED = 20;
const FIRST_HOUR = 8;

export interface DueTask {
  title: string;
  dueDate: Date | null;
  project: { name: string };
}

/** The calendar day to remind somebody of, like 2026-01-31. Null while it is too early in their time zone. */
export function reminderDay(now: Date, timeZone?: string): string | null {
  const hour = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: timeZone ?? 'UTC' });
  return Number(hour.format(now)) >= FIRST_HOUR ? dayIn(now, timeZone) : null;
}

/** Says when a task is due, seen from the given day. */
function describeDay(dueDate: Date, today: Date, locale?: string): string {
  const days = (dueDate.getTime() - today.getTime()) / DAY;
  if (days < 0) return `Late since ${createFormats({ locale }).day(dueDate)}`;
  return days < 1 ? 'Today' : 'Tomorrow';
}

/** The email. The list can be shorter than the total. */
export function writeReminder(tasks: DueTask[], total: number, today: Date, websiteUrl: string, locale?: string) {
  const lines = tasks.map(
    ({ title, dueDate, project }) => `- ${describeDay(dueDate!, today, locale)}: ${title} (${project.name})`,
  );
  if (total > tasks.length) lines.push(`- and ${total - tasks.length} more`);
  return {
    subject: total === 1 ? 'One of your tasks is due' : `${total} of your tasks are due`,
    text: `These tasks are assigned to you:\n\n${lines.join('\n')}\n\nOpen your dashboard:\n${websiteUrl}/dashboard\n\nYou can switch this email off in your settings:\n${websiteUrl}/settings?tab=notifications\n`,
  };
}
