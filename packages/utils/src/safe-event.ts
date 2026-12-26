/** The parts of an error report that may leave our systems. Everything else stays here. */
const ALLOWED = ['event_id', 'timestamp', 'platform', 'level', 'environment', 'release', 'exception', 'message', 'tags', 'user', 'sdk'];

/** Takes out what can name a person or open a door: email addresses, the part of an address after "?", and long secrets. */
export function removePersonalData(text: string): string {
  // Prisma prints the data of the call first, and the reason in the last line.
  const reason = /\binvocation\b/.test(text) ? (text.trim().split('\n').pop() ?? '') : text;
  return reason
    .replace(/[^\s"'`<>()=,;:]+@[^\s"'`<>(),;:]+/g, '[email]')
    .replace(/\?[^\s"'`)]+/g, '?[removed]')
    .replace(/[\w-]{40,}/g, '[secret]');
}

function cleanDeep(value: unknown): unknown {
  if (typeof value === 'string') return removePersonalData(value);
  if (Array.isArray(value)) return value.map(cleanDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, cleanDeep(each)]));
  }
  return value;
}

/** What goes to the monitoring service. It keeps only the allowed parts, so a new kind of data stays out by itself. */
export function toSafeEvent<T extends object>(event: T): T {
  return cleanDeep(Object.fromEntries(Object.entries(event).filter(([key]) => ALLOWED.includes(key)))) as T;
}
