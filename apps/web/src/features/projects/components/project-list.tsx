'use client';

import React, { useState } from 'react';
import { Button, ErrorMessage } from '@threebugs/ui';
import { useProjects } from '../hooks/use-projects';
import { ProjectCard } from './project-card';

interface ProjectListProps {
  limit: number;
  showPages?: boolean;
}

export function ProjectList({ limit, showPages = false }: ProjectListProps) {
  const [page, setPage] = useState(1);
  const { data, error, isPending, refetch } = useProjects({ page, limit });

  if (isPending) {
    return (
      <div role="status" aria-label="Loading projects" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-sm bg-bg-card" />
        ))}
      </div>
    );
  }

  // Keep showing the page when only a background reload failed.
  if (!data) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  if (data.meta.total === 0) {
    return (
      <div className="corner-brackets relative border border-line bg-bg-card py-12 text-center">
        <p className="font-medium">No projects yet</p>
        <p className="mt-1 text-sm text-text-muted">New projects appear here.</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.data.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>

      {showPages && data.meta.totalPages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.meta.hasPrevPage}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="font-mono text-xs text-text-muted">
            {data.meta.page} / {data.meta.totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.meta.hasNextPage}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </>
  );
}
