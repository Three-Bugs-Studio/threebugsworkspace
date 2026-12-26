const MINUTE = 60_000;

/** How long to wait after each failed try. */
const WAITS = [1, 5, 30, 2 * 60, 12 * 60].map((minutes) => minutes * MINUTE);

/** The first try, and one after each wait. */
export const MAX_TRIES = WAITS.length + 1;

/** While a server works on a job, the others leave it alone this long. After that, the server must have died. */
export const TAKEN_FOR = 5 * MINUTE;

/** Longer than any mail server or website may take, and much shorter than TAKEN_FOR. */
export const TRY_LIMIT = 2 * MINUTE;

/** How long a job can stay, so that a person can still look at one that failed for good. */
export const KEPT_FOR = 7 * 24 * 60 * MINUTE;

/** A clear refusal (4xx) stays the same. No answer, a broken server or "too many" can get better. */
export const isWorthAnotherTry = (error: string): boolean => !/^error 4(?!29)/.test(error);

/** When to try again after this many tries, or null when it was the last one. */
export const nextTry = (tries: number, now: Date): Date | null =>
  tries < MAX_TRIES ? new Date(now.getTime() + WAITS[tries - 1]) : null;
