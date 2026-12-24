import { Frequency } from '@threebugs/types';
import { nextRun } from './next-run';

describe('nextRun', () => {
  const next = (frequency: Frequency, startOn: string, after: string) =>
    nextRun(frequency, new Date(startOn), new Date(after)).toISOString().slice(0, 10);

  it('starts on the first day, then keeps the rhythm', () => {
    expect(next(Frequency.DAILY, '2026-03-10', '2026-03-01')).toBe('2026-03-10');
    expect(next(Frequency.DAILY, '2026-03-10', '2026-03-10')).toBe('2026-03-11');
    expect(next(Frequency.WEEKLY, '2026-03-10', '2026-03-10')).toBe('2026-03-17');
    // Weeks that passed while the server was off are skipped.
    expect(next(Frequency.WEEKLY, '2026-03-10', '2026-04-01')).toBe('2026-04-07');
  });

  it('uses the last day of short months, and returns to the real day', () => {
    expect(next(Frequency.MONTHLY, '2026-01-31', '2026-01-31')).toBe('2026-02-28');
    expect(next(Frequency.MONTHLY, '2026-01-31', '2026-02-28')).toBe('2026-03-31');
    expect(next(Frequency.MONTHLY, '2026-01-31', '2027-12-31')).toBe('2028-01-31');
    expect(next(Frequency.MONTHLY, '2026-01-15', '2026-03-10')).toBe('2026-03-15');
  });
});
