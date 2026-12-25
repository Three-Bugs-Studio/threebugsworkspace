'use client';

import React from 'react';
import Link from 'next/link';
import { ErrorMessage, Loading } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useDashboard } from '../hooks/use-dashboard';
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
    <>
      <PageHeader label="Dashboard" title={`Hi, ${me?.name}`}>
        {!isNew && <NewProjectButton />}
      </PageHeader>
      {isPending && <Loading />}
      {!data && <ErrorMessage error={error} onRetry={() => refetch()} />}
      {data && (
        <>
          {steps && <FirstSteps done={steps} projectId={data.projects[0]?.id} />}
          {data.projects.length > 0 && <WaitingList tasks={data.waiting} total={data.waitingTotal} />}
          {data.projects.length > 0 && (
            <section aria-labelledby="projects">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2 id="projects" className="text-lg font-semibold">
                  Projects
                </h2>
                <Link href="/projects" className="rounded-md py-2.5 text-sm font-medium text-brand-orange hover:underline">
                  All projects
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
                {data.projects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            </section>
          )}
          {data.projects.length === 0 && !isNew && <NoProjects />}
        </>
      )}
    </>
  );
}
