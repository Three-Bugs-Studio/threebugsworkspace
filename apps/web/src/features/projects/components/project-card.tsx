'use client';

import React from 'react';
import Link from 'next/link';
import { ListedProjectDto } from '@threebugs/types';
import { ProgressBar } from './progress-bar';
import { StatusBadge } from './status-badge';

export function ProjectCard({ project }: { project: ListedProjectDto }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex flex-col rounded-2xl border border-line bg-bg-card p-4 hover:border-brand-orange sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words font-semibold">{project.name}</h2>
        <StatusBadge status={project.status} />
      </div>
      <p className="mb-3 mt-2 line-clamp-2 text-sm text-text-muted">
        {project.description || 'No description'}
      </p>
      <div className="mt-auto">
        <ProgressBar progress={project.progress} />
      </div>
    </Link>
  );
}
