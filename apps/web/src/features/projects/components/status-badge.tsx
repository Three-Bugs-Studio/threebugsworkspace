import React from 'react';
import { ProjectStatus } from '@threebugs/types';
import { Badge } from '@threebugs/ui';

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  [ProjectStatus.PLANNED]: 'Planned',
  [ProjectStatus.ACTIVE]: 'Active',
  [ProjectStatus.ON_HOLD]: 'On hold',
  [ProjectStatus.COMPLETED]: 'Completed',
  [ProjectStatus.ARCHIVED]: 'Archived',
};

const STATUS_TONES = {
  [ProjectStatus.PLANNED]: 'blue',
  [ProjectStatus.ACTIVE]: 'green',
  [ProjectStatus.ON_HOLD]: 'amber',
  [ProjectStatus.COMPLETED]: 'purple',
  [ProjectStatus.ARCHIVED]: 'neutral',
} as const;

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}
