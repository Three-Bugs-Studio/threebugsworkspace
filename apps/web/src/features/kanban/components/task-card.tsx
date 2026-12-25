'use client';

import React from 'react';
import { ApprovalStatus, TaskDto, TaskPriority, TaskStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { dayIn } from '@threebugs/utils';
import { Avatar } from '@/components/avatar';
import { useFormats } from '@/features/auth';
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

export const APPROVAL_LABELS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.REQUESTED]: 'Waiting for approval',
  [ApprovalStatus.APPROVED]: 'Approved',
  [ApprovalStatus.CHANGES_REQUESTED]: 'Changes wanted',
};

const APPROVAL_COLORS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.REQUESTED]: 'text-amber-300',
  [ApprovalStatus.APPROVED]: 'text-emerald-300',
  [ApprovalStatus.CHANGES_REQUESTED]: 'text-purple-300',
};

type TaskCardData = Pick<TaskDto, 'title' | 'description' | 'status' | 'priority' | 'dueDate' | 'dependencies'> &
  Partial<Pick<TaskDto, 'number' | 'labels' | 'assignee' | 'isInternal' | 'approval'>>;

export const TaskCard: React.FC<{ task: TaskCardData }> = ({ task }) => {
  const formats = useFormats();
  const openDependencies =
    task.dependencies?.filter(
      (dep) => dep.dependsOnTask && dep.dependsOnTask.status !== TaskStatus.DONE,
    ).length ?? 0;
  const isBlocked = openDependencies > 0 && task.status !== TaskStatus.DONE;

  const isLate =
    Boolean(task.dueDate) &&
    task.status !== TaskStatus.DONE &&
    new Date(task.dueDate!).toISOString().slice(0, 10) < dayIn(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);

  return (
    <div
      className={cn(
        'select-none rounded-md border border-line bg-bg-card p-3 shadow-sm hover:border-brand-orange',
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
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
        {task.number && <span className="font-mono">TASK-{task.number}</span>}
        <span className={PRIORITY_COLORS[task.priority]}>{PRIORITY_LABELS[task.priority]}</span>
        {task.isInternal && <span className="text-purple-300">Internal</span>}
        {task.approval && (
          <span className={cn('font-medium', APPROVAL_COLORS[task.approval])}>{APPROVAL_LABELS[task.approval]}</span>
        )}
        {isBlocked && <span className="text-amber-300">Blocked by {openDependencies}</span>}
        {task.dueDate && (
          <span className={cn(isLate && 'font-medium text-red-400')}>
            {isLate ? 'Late, was due' : 'Due'} {formats.day(task.dueDate)}
          </span>
        )}
      </div>
      {task.assignee && (
        <p className="mt-3 flex items-center gap-2 text-xs text-text-muted">
          <Avatar name={task.assignee.name} className="h-5 w-5" />
          <span className="min-w-0 truncate">{task.assignee.name}</span>
        </p>
      )}
    </div>
  );
};
