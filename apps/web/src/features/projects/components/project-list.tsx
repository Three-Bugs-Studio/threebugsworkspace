'use client';

import React, { useDeferredValue, useState } from 'react';
import { Button, EmptyState, ErrorMessage, inputStyles } from '@threebugs/ui';
import { useProjects } from '../hooks/use-projects';
import { NoProjects } from './no-projects';
import { ProjectCard } from './project-card';

export function ProjectList({ limit }: { limit: number }) {
  // The step tells from which side the new page comes in.
  const [{ page, step }, setPage] = useState({ page: 1, step: 1 });
  const [text, setText] = useState('');
  const search = useDeferredValue(text.trim());
  const { data, error, isPending, refetch } = useProjects({ page, limit, search });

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

  if (data.meta.total === 0 && !search) {
    return <NoProjects />;
  }

  return (
    <>
      <input
        type="search"
        aria-label="Search projects"
        placeholder="Search projects"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setPage({ page: 1, step: -1 });
        }}
        className={`${inputStyles} mb-6 sm:max-w-sm`}
      />
      {data.meta.total === 0 && <EmptyState title="Nothing found" text="No project has this in its name." />}
      <div
        key={data.meta.page}
        style={{ '--step': step } as React.CSSProperties}
        className="page-in grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3"
      >
        {data.data.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>

      {data.meta.totalPages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.meta.hasPrevPage}
            onClick={() => setPage({ page: page - 1, step: -1 })}
          >
            Previous
          </Button>
          <span className="text-sm text-text-muted">
            Page <span key={data.meta.page} className="tick">{data.meta.page}</span> of {data.meta.totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.meta.hasNextPage}
            onClick={() => setPage({ page: page + 1, step: 1 })}
          >
            Next
          </Button>
        </nav>
      )}
    </>
  );
}
