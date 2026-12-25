'use client';

import React from 'react';
import { ApprovalStatus, TaskActivityDto, TaskPriority } from '@threebugs/types';
import { ErrorMessage } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { COLUMNS } from '../columns';
import { useTaskActivity } from '../hooks/use-tasks';
import { PRIORITY_LABELS } from './task-card';

const FIELD_LABELS: Record<string, string> = { startDate: 'start date', dueDate: 'due date' };

/** From GitHub, Vercel and Netlify. */
const EXTERNAL = ['commit', 'issue', 'pull request', 'deployment'];

const APPROVAL_TEXTS: Record<string, string> = {
  [ApprovalStatus.REQUESTED]: 'asked the client to approve this',
  [ApprovalStatus.APPROVED]: 'approved this',
  [ApprovalStatus.CHANGES_REQUESTED]: 'asked for changes',
};

const describeValue = (field: string, value?: string | null) => {
  if (!value) return 'nothing';
  if (field === 'status') return COLUMNS.find(({ id }) => id === value)?.label ?? value;
  if (field === 'priority') return PRIORITY_LABELS[value as TaskPriority] ?? value;
  return value;
};

const describe = ({ field, from, to }: TaskActivityDto) => {
  if (field === 'created') return 'created the task';
  if (field === 'description') return 'changed the description';
  if (field === 'note') return to;
  if (field === 'approval') {
    if (to) return APPROVAL_TEXTS[to];
    return from === ApprovalStatus.APPROVED ? 'removed the approval' : 'took back the approval request';
  }
  return `changed the ${FIELD_LABELS[field] ?? field} from ${describeValue(field, from)} to ${describeValue(field, to)}`;
};

export function TaskHistory({ projectId, taskId }: { projectId: string; taskId: string }) {
  const formats = useFormats();
  const { data: activity, error, refetch } = useTaskActivity(projectId, taskId);

  return (
    <>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <ul className="space-y-3 text-sm">
        {activity?.map((entry) => (
          <li key={entry.id} className="break-words">
            {entry.actor ? (
              <span className="font-medium">{entry.actor.name}</span>
            ) : (
              <span className="font-mono text-xs uppercase text-text-muted">System</span>
            )}{' '}
            {entry.url ? (
              <>
                {entry.field}:{' '}
                <a href={entry.url} target="_blank" rel="noreferrer" className="text-brand-orange hover:underline">
                  {entry.to}
                </a>
              </>
            ) : EXTERNAL.includes(entry.field) ? (
              `${entry.field}: ${entry.to}`
            ) : (
              describe(entry)
            )}
            <span className="block text-xs text-text-muted">{formats.dateTime(entry.createdAt)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
