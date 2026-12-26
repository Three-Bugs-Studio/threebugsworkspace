import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_FILTER, filterTasks, NOBODY } from './filter-tasks.ts';

const label = (id: string) => ({ id, name: id, color: '#fff' }) as never;
const TASKS = [
  { number: 1, title: 'Draw the logo', description: 'In orange', assigneeId: 'ann', labels: [label('design')] },
  { number: 12, title: 'Thiết kế Menu', description: null, assigneeId: 'ben', labels: [label('design'), label('web')] },
  { number: 3, title: 'Write texts', assigneeId: null },
];
const find = (filter: Partial<typeof EMPTY_FILTER>) =>
  filterTasks(TASKS, { ...EMPTY_FILTER, ...filter }).map(({ number }) => number);

test('shows everything without a filter', () => {
  assert.deepEqual(find({}), [1, 12, 3]);
  assert.deepEqual(find({ text: '   ' }), [1, 12, 3]);
});

test('finds a part of the title, the description or the number', () => {
  assert.deepEqual(find({ text: ' LOGO ' }), [1]);
  assert.deepEqual(find({ text: 'orange' }), [1]);
  assert.deepEqual(find({ text: 'task-12' }), [12]);
  assert.deepEqual(find({ text: 'thiết kế'.normalize('NFD') }), [12]);
  assert.deepEqual(find({ text: 'nothing like this' }), []);
});

test('finds the tasks of one person, or of nobody', () => {
  assert.deepEqual(find({ person: 'ann' }), [1]);
  assert.deepEqual(find({ person: NOBODY }), [3]);
});

test('needs one of the labels, and everything else too', () => {
  assert.deepEqual(find({ labelIds: ['web', 'design'] }), [1, 12]);
  assert.deepEqual(find({ labelIds: ['design'], person: 'ben', text: 'menu' }), [12]);
  assert.deepEqual(find({ labelIds: ['design'], person: NOBODY }), []);
});
