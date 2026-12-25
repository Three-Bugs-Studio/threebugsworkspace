'use client';

import React from 'react';
import { ErrorMessage } from '@threebugs/ui';
import { useCanEdit, useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useDashboard } from '../hooks/use-dashboard';
import { DashboardSkeleton } from './dashboard-skeleton';
import { DueCalendar } from './due-calendar';
import { FinishedChart } from './finished-chart';
import { FirstSteps } from './first-steps';
import { NewProjectButton } from './new-project-button';
import { NoProjects } from './no-projects';
import { ProjectProgress } from './project-progress';
import { StatusRing } from './status-ring';
import { WaitingList } from './waiting-list';

export function DashboardPageContent() {
  const { data: me } = useMe();
  const isTeam = useCanEdit();
  const { data, error, isPending, refetch } = useDashboard();
  const steps = data?.steps && !Object.values(data.steps).every(Boolean) ? data.steps : null;
  // The first step has the same button.
  const isNew = steps?.project === false;
  const waiting = data && <WaitingList tasks={data.waiting} total={data.waitingTotal} />;
  const projects = data && <ProjectProgress projects={data.projects} />;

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
        {isTeam && data && data.waitingTotal > 0 && (
          <a
            href="#waiting"
            className="flex h-10 items-center gap-2 rounded-full border border-line bg-bg-card px-4 text-sm font-medium hover:border-brand-orange xl:hidden"
          >
            <span aria-hidden className="h-2 w-2 rounded-full bg-brand-orange" />
            {data.waitingTotal} waiting for you
          </a>
        )}
        {!isNew && <NewProjectButton />}
      </PageHeader>
      {isPending && <DashboardSkeleton />}
      {!data && <ErrorMessage error={error} onRetry={() => refetch()} />}
      {data && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {steps && <FirstSteps done={steps} projectId={data.projects[0]?.id} />}
          {data.projects.length > 0 && (
            <>
              {isTeam ? (
                <FinishedChart today={data.today} />
              ) : (
                <div className="space-y-4 md:col-span-2 xl:row-span-2">
                  {waiting}
                  {projects}
                </div>
              )}
              <DueCalendar today={data.today} due={data.due} />
              {isTeam && waiting}
              <StatusRing
                counts={data.taskCounts}
                late={data.due.filter(({ dueDate }) => new Date(dueDate) < new Date(data.today)).length}
              />
              {isTeam && projects}
            </>
          )}
          {data.projects.length === 0 && !isNew && <NoProjects />}
        </div>
      )}
    </div>
  );
}
