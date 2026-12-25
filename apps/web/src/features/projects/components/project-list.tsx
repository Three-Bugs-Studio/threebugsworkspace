'use client';

import React, { useState } from 'react';
import { Button, EmptyState, ErrorMessage } from '@threebugs/ui';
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
      <div role="status" aria-label="Loading projects" className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-44 motion-safe:animate-pulse rounded-md bg-bg-card" />
        ))}
      </div>
    );
  }

  // Keep showing the page when only a background reload failed.
  if (!data) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  if (data.meta.total === 0) {
    return <EmptyState title="No projects yet" text="A project holds the tasks, files and people of one job. New ones appear here." />;
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
        {data.data.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>

      {showPages && data.meta.totalPages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.meta.hasPrevPage}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-text-muted">
            Page {data.meta.page} of {data.meta.totalPages}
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
