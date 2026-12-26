import { MAX_LISTED, reminderDay, writeReminder } from './due-tasks';

describe('reminderDay', () => {
  it('waits for 8:00 in the time zone of the person', () => {
    // 1:00 in Vietnam is 18:00 of the day before in UTC.
    expect(reminderDay(new Date('2026-12-25T18:00:00Z'), 'Asia/Ho_Chi_Minh')).toBeNull();
    expect(reminderDay(new Date('2026-12-26T00:59:00Z'), 'Asia/Ho_Chi_Minh')).toBeNull();
    expect(reminderDay(new Date('2026-12-26T01:00:00Z'), 'Asia/Ho_Chi_Minh')).toBe('2026-12-26');
    expect(reminderDay(new Date('2026-12-26T01:00:00Z'), 'America/New_York')).toBe('2026-12-25');
    expect(reminderDay(new Date('2026-12-26T07:59:00Z'))).toBeNull();
    expect(reminderDay(new Date('2026-12-26T08:00:00Z'))).toBe('2026-12-26');
  });

  it('is too early at midnight', () => {
    expect(reminderDay(new Date('2026-12-26T00:00:00Z'))).toBeNull();
  });
});

describe('writeReminder', () => {
  const today = new Date('2026-12-26');
  const task = (title: string, day: string) => ({ title, dueDate: new Date(day), project: { name: 'Site' } });

  it('says when each task is due', () => {
    const tasks = [task('Logo', '2026-12-24'), task('Menu', '2026-12-26'), task('Footer', '2026-12-27')];
    const { subject, text } = writeReminder(tasks, 3, today, 'https://app.example');
    expect(subject).toBe('3 of your tasks are due');
    expect(text).toContain('- Late since Dec 24: Logo (Site)\n- Today: Menu (Site)\n- Tomorrow: Footer (Site)\n');
    expect(text).toContain('https://app.example/dashboard');
    expect(text).toContain('https://app.example/settings?tab=notifications');
  });

  it('names one task, and counts those that do not fit', () => {
    expect(writeReminder([task('Logo', '2026-12-26')], 1, today, '').subject).toBe('One of your tasks is due');
    const many = Array.from({ length: MAX_LISTED }, () => task('Logo', '2026-12-26'));
    expect(writeReminder(many, 25, today, '').text).toContain('- and 5 more');
  });
});
