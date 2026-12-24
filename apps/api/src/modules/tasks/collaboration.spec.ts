import { TaskPriority, TaskStatus } from '@threebugs/types';
import { findMentions } from './mentions';
import { taskChanges } from './task-activity';

describe('findMentions', () => {
  const people = ['Ann', 'Ann Lee', 'Đông Dương', 'Bob'].map((name) => ({ name }));
  const mentioned = (body: string) => findMentions(body, people).map(({ name }) => name);

  it('finds full names in any case, and prefers the longest one', () => {
    expect(mentioned('hi @ann lee, ask @Bob.')).toEqual(['Ann Lee', 'Bob']);
    expect(mentioned('@Ann Lee and @Ann')).toEqual(['Ann', 'Ann Lee']);
    expect(mentioned('cảm ơn @Đông Dương!')).toEqual(['Đông Dương']);
  });

  it('ignores longer names and plain text', () => {
    expect(mentioned('@Bobby and Bob, @Anna')).toEqual([]);
  });
});

describe('taskChanges', () => {
  const task = {
    title: 'Logo',
    description: 'old',
    status: TaskStatus.TODO,
    priority: TaskPriority.LOW,
    assignee: null,
    dueDate: null,
    isInternal: false,
    labels: [],
  };

  it('lists changed fields, without repeating the description', () => {
    const after = { ...task, description: 'new', status: TaskStatus.DONE, assignee: { id: '1', name: 'Ann' } };
    expect(taskChanges(task, after)).toEqual([
      { field: 'description' },
      { field: 'status', from: 'TODO', to: 'DONE' },
      { field: 'assignee', from: null, to: 'Ann' },
    ]);
    expect(taskChanges(task, { ...task })).toEqual([]);
  });
});
