import { TaskStatus } from '@threebugs/types';

export const COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: TaskStatus.TODO, label: 'To do', color: 'bg-zinc-500' },
  { id: TaskStatus.IN_PROGRESS, label: 'In progress', color: 'bg-blue-400' },
  { id: TaskStatus.IN_REVIEW, label: 'In review', color: 'bg-purple-400' },
  { id: TaskStatus.DONE, label: 'Done', color: 'bg-emerald-400' },
];
