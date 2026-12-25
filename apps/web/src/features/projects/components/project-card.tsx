'use client';

import React from 'react';
import Link from 'next/link';
import { DashboardDto, ProjectDto } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { ProgressRing } from './progress-ring';
import { StatusBadge } from './status-badge';

/** Shows the progress when it is known, otherwise when the project was made. */
export function ProjectCard({ project }: { project: ProjectDto | DashboardDto['projects'][number] }) {
  const formats = useFormats();
  const progress = 'progress' in project ? project.progress : null;

  return (
    <Link
      href={`/projects/${project.id}`}
      className={cn(
        'flex flex-col rounded-lg border border-line bg-bg-card p-4 hover:border-brand-orange sm:p-6',
        progress && 'spotlight',
      )}
      onPointerMove={({ currentTarget, clientX, clientY }) => {
        const { left, top } = currentTarget.getBoundingClientRect();
        currentTarget.style.setProperty('--x', `${clientX - left}px`);
        currentTarget.style.setProperty('--y', `${clientY - top}px`);
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words font-semibold">{project.name}</h2>
        <StatusBadge status={project.status} />
      </div>
      <p className="mb-6 mt-2 line-clamp-2 text-sm text-text-muted">
        {project.description || 'No description'}
      </p>
      {progress ? (
        <div className="mt-auto flex items-center gap-4 text-xs text-text-muted">
          <ProgressRing done={progress.done} total={progress.total} />
          <p className="flex min-w-0 flex-wrap gap-x-4 gap-y-1">
            <span>{progress.total ? `${progress.done} of ${progress.total} tasks done` : 'No tasks yet'}</span>
            {progress.late > 0 && <span className="font-medium text-red-400">{progress.late} late</span>}
            {progress.nextDueDate && <span>Next due {formats.day(progress.nextDueDate)}</span>}
          </p>
        </div>
      ) : (
        <p className="mt-auto text-xs text-text-muted">
          {'createdAt' in project && `Created ${formats.date(project.createdAt)}`}
        </p>
      )}
    </Link>
  );
}
