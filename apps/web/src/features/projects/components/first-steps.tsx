import React from 'react';
import Link from 'next/link';
import { CheckIcon } from '@phosphor-icons/react/ssr';
import { DashboardDto } from '@threebugs/types';
import { buttonStyles, cn } from '@threebugs/ui';
import { NewProjectButton } from './new-project-button';

interface FirstStepsProps {
  done: NonNullable<DashboardDto['steps']>;
  /** Where to add the first task. */
  projectId?: string;
}

export function FirstSteps({ done, projectId }: FirstStepsProps) {
  const steps = [
    {
      title: 'Create a project',
      text: 'It holds the tasks and people of one job.',
      isDone: done.project,
      action: <NewProjectButton />,
    },
    {
      title: 'Add a task',
      text: 'Put the first piece of work on the board.',
      isDone: done.task,
      action: projectId && (
        <Link href={`/projects/${projectId}`} className={buttonStyles('secondary')}>
          Open the board
        </Link>
      ),
    },
    {
      title: 'Invite a client',
      text: 'They follow the progress and approve your work.',
      isDone: done.client,
      // A client needs a project to look at.
      action: done.project && (
        <Link href="/people" className={buttonStyles('secondary')}>
          Go to People
        </Link>
      ),
    },
  ];
  const count = steps.filter(({ isDone }) => isDone).length;
  const next = steps.findIndex(({ isDone }) => !isDone);

  return (
    <section
      aria-labelledby="first-steps"
      className="panel rise rounded-2xl border border-line md:col-span-2 xl:col-span-3"
    >
      <div className="p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="first-steps" className="text-lg font-semibold">
            Getting started
          </h2>
          <p className="text-sm text-text-muted">
            {count} of {steps.length} done
          </p>
        </div>
        <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="grow h-full rounded-full bg-brand-orange"
            style={{ width: `${(count / steps.length) * 100}%` }}
          />
        </div>
      </div>
      <ol className="divide-y divide-line border-t border-line">
        {steps.map(({ title, text, isDone, action }, index) => (
          <li key={title} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-6">
            <span
              aria-hidden
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-field text-xs font-semibold',
                isDone && 'pop border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
                index === next && 'ping-ring border-brand-orange',
              )}
            >
              {isDone ? <CheckIcon weight="bold" className="h-4 w-4" /> : index + 1}
            </span>
            <div className="min-w-0 flex-1 basis-40">
              <p className={cn('text-sm font-medium', isDone && 'text-text-muted')}>
                {title}
                {isDone && <span className="sr-only"> (done)</span>}
              </p>
              {!isDone && <p className="text-sm text-text-muted">{text}</p>}
            </div>
            {!isDone && action}
          </li>
        ))}
      </ol>
    </section>
  );
}
