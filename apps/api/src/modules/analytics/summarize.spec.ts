import { dayIn } from '@threebugs/utils';
import { summarize, TaskTimes } from './summarize';

describe('summarize', () => {
  const task = (created: string, started: string | null, completed: string | null, due: string | null): TaskTimes => ({
    createdAt: new Date(created),
    startedAt: started ? new Date(started) : null,
    completedAt: completed ? new Date(completed) : null,
    dueDate: due ? new Date(due) : null,
  });
  const range = {
    from: '2026-03-01',
    to: '2026-03-04',
    today: '2026-03-03',
    toDay: (moment: Date) => dayIn(moment, 'Asia/Ho_Chi_Minh'),
  };

  it('counts per day in the time zone of the studio', () => {
    const { days, completed, averageCycleDays } = summarize(
      [
        // 20:00 in UTC is already the next day in Vietnam.
        task('2026-02-01T00:00Z', '2026-02-28T20:00Z', '2026-03-01T20:00Z', '2026-03-01'),
        task('2026-02-01T00:00Z', '2026-03-01T03:00Z', '2026-03-03T03:00Z', '2026-03-04'),
        task('2026-03-02T03:00Z', null, null, null),
        // Straight to done: counts, but has no duration.
        task('2026-03-03T03:00Z', null, '2026-03-03T04:00Z', null),
        // Done before the range.
        task('2026-01-01T00:00Z', '2026-01-01T00:00Z', '2026-02-20T00:00Z', '2026-03-09'),
      ],
      range,
    );
    expect(days).toEqual([
      { date: '2026-03-01', completed: 0, open: 2, planned: 1 },
      { date: '2026-03-02', completed: 1, open: 2, planned: 2 },
      { date: '2026-03-03', completed: 2, open: 1, planned: 3 },
      { date: '2026-03-04', completed: 0, open: null, planned: 2 },
    ]);
    expect(completed).toBe(3);
    expect(averageCycleDays).toBe(1.5);
  });

  it('works without tasks', () => {
    expect(summarize([], range)).toMatchObject({ completed: 0, averageCycleDays: null });
  });
});
