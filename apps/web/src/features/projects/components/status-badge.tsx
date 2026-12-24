import React from 'react';
import { ProjectStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  [ProjectStatus.PLANNED]: 'Planned',
  [ProjectStatus.ACTIVE]: 'Active',
  [ProjectStatus.ON_HOLD]: 'On hold',
  [ProjectStatus.COMPLETED]: 'Completed',
  [ProjectStatus.ARCHIVED]: 'Archived',
};

const STATUS_COLORS: Record<ProjectStatus, string> = {
  [ProjectStatus.PLANNED]: 'border-blue-500/40 text-blue-300',
  [ProjectStatus.ACTIVE]: 'border-emerald-500/40 text-emerald-300',
  [ProjectStatus.ON_HOLD]: 'border-amber-500/40 text-amber-300',
  [ProjectStatus.COMPLETED]: 'border-purple-500/40 text-purple-300',
  [ProjectStatus.ARCHIVED]: 'border-line text-text-muted',
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider',
        STATUS_COLORS[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
