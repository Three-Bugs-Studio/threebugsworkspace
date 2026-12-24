export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

type DateInput = Date | string;

/** The calendar day of a moment in a time zone, like 2026-01-31. */
export const dayIn = (moment: DateInput, timeZone = 'UTC'): string =>
  // Sweden writes dates like that.
  new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date(moment));

/** Without a time zone, the one of the device is used. */
export function createFormats({ locale = 'en-US', currency = 'USD', timeZone }: { locale?: string; currency?: string; timeZone?: string }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone });
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone });
  // A due date is a day, not a moment, so it must not shift with the viewer's time zone.
  const day = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency });
  return {
    date: (value: DateInput) => date.format(new Date(value)),
    dateTime: (value: DateInput) => dateTime.format(new Date(value)),
    day: (value: DateInput) => day.format(new Date(value)),
    money: (value: number) => money.format(value),
  };
}

export function truncateText(text: string, length = 100): string {
  if (text.length <= length) return text;
  return text.substring(0, length) + '...';
}
