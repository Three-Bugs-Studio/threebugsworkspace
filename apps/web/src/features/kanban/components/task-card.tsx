import React from 'react';
import { TaskDto, TaskPriority, TaskStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { LabelChip } from './label-chip';

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  [TaskPriority.LOW]: 'Low',
  [TaskPriority.MEDIUM]: 'Medium',
  [TaskPriority.HIGH]: 'High',
  [TaskPriority.URGENT]: 'Urgent',
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  [TaskPriority.LOW]: 'text-zinc-400',
  [TaskPriority.MEDIUM]: 'text-blue-300',
  [TaskPriority.HIGH]: 'text-orange-300',
  [TaskPriority.URGENT]: 'text-red-400',
};

type TaskCardData = Pick<TaskDto, 'title' | 'description' | 'status' | 'priority' | 'dueDate' | 'dependencies'> &
  Partial<Pick<TaskDto, 'labels' | 'assignee' | 'isInternal'>>;

export const TaskCard: React.FC<{ task: TaskCardData }> = ({ task }) => {
  const openDependencies =
    task.dependencies?.filter(
      (dep) => dep.dependsOnTask && dep.dependsOnTask.status !== TaskStatus.DONE,
    ).length ?? 0;
  const isBlocked = openDependencies > 0 && task.status !== TaskStatus.DONE;

  return (
    <div
      className={cn(
        'select-none rounded-sm border border-line bg-bg-card p-3 hover:border-brand-orange',
        isBlocked && 'border-amber-500/50',
      )}
    >
      <p className="line-clamp-3 break-words text-sm font-medium">{task.title}</p>
      {task.description && (
        <p className="mt-1 line-clamp-2 break-words text-xs text-text-muted">{task.description}</p>
      )}
      {task.labels && task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {task.labels.map((label) => (
            <LabelChip key={label.id} label={label} />
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-text-muted">
        <span className={PRIORITY_COLORS[task.priority]}>{PRIORITY_LABELS[task.priority]}</span>
        {task.isInternal && <span className="text-purple-300">Internal</span>}
        {isBlocked && <span className="text-amber-300">Blocked by {openDependencies}</span>}
        {task.dueDate && (
          // A due date is a day, not a moment, so it must not shift with the viewer's time zone.
          <span>
            Due{' '}
            {new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
          </span>
        )}
        {task.assignee && <span className="min-w-0 truncate">{task.assignee.name}</span>}
      </div>
    </div>
  );
};
