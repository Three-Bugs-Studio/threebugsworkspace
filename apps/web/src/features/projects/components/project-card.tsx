'use client';

import React from 'react';
import Link from 'next/link';
import { ProjectDto } from '@threebugs/types';
import { useFormats } from '@/features/auth';
import { StatusBadge } from './status-badge';

export function ProjectCard({ project }: { project: ProjectDto }) {
  const formats = useFormats();

  return (
    <Link
      href={`/projects/${project.id}`}
      className="flex flex-col rounded-sm border border-line bg-bg-card p-5 hover:border-brand-orange"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-lg font-semibold">{project.name}</h2>
        <StatusBadge status={project.status} />
      </div>
      <p className="mb-4 mt-2 line-clamp-2 text-sm text-text-muted">
        {project.description || 'No description'}
      </p>
      <p className="mt-auto border-t border-line pt-3 font-mono text-xs text-text-muted">
        Created {formats.date(project.createdAt)}
      </p>
    </Link>
  );
}
