import { isWorthAnotherTry, MAX_TRIES, nextTry, TAKEN_FOR, TRY_LIMIT } from './job-times';

describe('nextTry', () => {
  const now = new Date('2026-12-26T10:00:00Z');

  it('waits longer after each try, and gives up after the last one', () => {
    const minutes = [1, 2, 3, 4, 5].map((tries) => (nextTry(tries, now)!.getTime() - now.getTime()) / 60_000);
    expect(minutes).toEqual([1, 5, 30, 120, 720]);
    expect(nextTry(MAX_TRIES, now)).toBeNull();
    expect(nextTry(MAX_TRIES + 1, now)).toBeNull();
  });

  it('tries again only when that can help', () => {
    expect(['no answer', 'error 500', 'error 503', 'error 429'].every(isWorthAnotherTry)).toBe(true);
    expect(['error 404', 'error 403', 'error 422'].some(isWorthAnotherTry)).toBe(false);
  });

  it('ends a try before another server may take the job', () => {
    expect(TRY_LIMIT).toBeLessThan(TAKEN_FOR);
  });
});
