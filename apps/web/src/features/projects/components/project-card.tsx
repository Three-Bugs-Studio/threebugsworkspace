'use client';

import React from 'react';
import Link from 'next/link';
import { DashboardDto, ProjectDto } from '@threebugs/types';
import { useFormats } from '@/features/auth';
import { StatusBadge } from './status-badge';

/** Shows the progress when it is known, otherwise when the project was made. */
export function ProjectCard({ project }: { project: ProjectDto | DashboardDto['projects'][number] }) {
  const formats = useFormats();
  const progress = 'progress' in project ? project.progress : null;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex flex-col rounded-lg border border-line bg-bg-card p-4 hover:border-brand-orange sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words font-semibold">{project.name}</h2>
        <StatusBadge status={project.status} />
      </div>
      <p className="mb-6 mt-2 line-clamp-2 text-sm text-text-muted">
        {project.description || 'No description'}
      </p>
      {progress ? (
        <div className="mt-auto text-xs text-text-muted">
          <div aria-hidden className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-emerald-400"
              style={{ width: `${progress.total && (progress.done / progress.total) * 100}%` }}
            />
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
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
