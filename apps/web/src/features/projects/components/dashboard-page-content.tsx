'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRightIcon } from '@phosphor-icons/react/ssr';
import { ErrorMessage } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useDashboard } from '../hooks/use-dashboard';
import { DashboardSkeleton } from './dashboard-skeleton';
import { FirstSteps } from './first-steps';
import { NewProjectButton } from './new-project-button';
import { NoProjects } from './no-projects';
import { ProjectCard } from './project-card';
import { WaitingList } from './waiting-list';

export function DashboardPageContent() {
  const { data: me } = useMe();
  const { data, error, isPending, refetch } = useDashboard();
  const steps = data?.steps && !Object.values(data.steps).every(Boolean) ? data.steps : null;
  // The first step has the same button.
  const isNew = steps?.project === false;

  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="dashboard-glow swiss-grid absolute -inset-x-4 -top-6 -z-10 h-64 sm:-inset-x-6 lg:-inset-x-8 lg:-top-8"
      />
      <PageHeader
        label="Dashboard"
        title={`Hi, ${me?.name}`.split(' ').map((word, index) => (
          <React.Fragment key={index}>
            {index > 0 && ' '}
            <span className="reveal inline-block" style={{ '--i': index } as React.CSSProperties}>
              {word}
            </span>
          </React.Fragment>
        ))}
      >
        {!isNew && <NewProjectButton />}
      </PageHeader>
      {isPending && <DashboardSkeleton />}
      {!data && <ErrorMessage error={error} onRetry={() => refetch()} />}
      {data && (
        <div className="grid gap-10 xl:grid-cols-[3fr_2fr] xl:items-start xl:gap-8">
          {steps && <FirstSteps done={steps} projectId={data.projects[0]?.id} />}
          {data.projects.length > 0 && (
            <WaitingList tasks={data.waiting} total={data.waitingTotal} />
          )}
          {data.projects.length > 0 && (
            <section aria-labelledby="projects" className="min-w-0">
              <div className="mb-4 flex h-7 items-center justify-between gap-4">
                <h2 id="projects" className="text-lg font-semibold">
                  Projects
                </h2>
                <Link
                  href="/projects"
                  className="group flex items-center gap-1.5 rounded-md py-2.5 text-sm font-medium text-brand-orange hover:underline"
                >
                  All projects
                  <ArrowRightIcon weight="bold"
                    aria-hidden
                    className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                  />
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 xl:gap-4">
                {data.projects.map((project, index) => (
                  <div
                    key={project.id}
                    className="rise grid"
                    style={{ '--i': index + 2 } as React.CSSProperties}
                  >
                    <ProjectCard project={project} />
                  </div>
                ))}
              </div>
            </section>
          )}
          {data.projects.length === 0 && !isNew && <NoProjects />}
        </div>
      )}
    </div>
  );
}
