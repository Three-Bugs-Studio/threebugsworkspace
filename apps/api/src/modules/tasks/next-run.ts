import { Frequency } from '@threebugs/types';

const DAY = 24 * 60 * 60 * 1000;

/** The same day of a later month. Months without that day use their last one. */
function addMonths(start: Date, months: number): Date {
  const [year, month] = [start.getUTCFullYear(), start.getUTCMonth() + months];
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay)));
}

/** The first day after the given one. All dates are midnight UTC. */
export function nextRun(frequency: Frequency, startOn: Date, after: Date): Date {
  if (startOn > after) return startOn;
  if (frequency === Frequency.MONTHLY) {
    const months =
      (after.getUTCFullYear() - startOn.getUTCFullYear()) * 12 + after.getUTCMonth() - startOn.getUTCMonth();
    const sameMonth = addMonths(startOn, months);
    return sameMonth > after ? sameMonth : addMonths(startOn, months + 1);
  }
  const step = (frequency === Frequency.WEEKLY ? 7 : 1) * DAY;
  const steps = Math.floor((after.getTime() - startOn.getTime()) / step) + 1;
  return new Date(startOn.getTime() + steps * step);
}
