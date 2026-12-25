'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRightIcon } from '@phosphor-icons/react/ssr';
import { DashboardDto } from '@threebugs/types';
import { useFormats } from '@/features/auth';
import { DashboardCard } from './dashboard-card';
import { StatusBadge } from './status-badge';

export function ProjectProgress({ projects }: { projects: DashboardDto['projects'] }) {
  const formats = useFormats();

  return (
    <DashboardCard
      id="projects"
      title="Projects"
      index={4}
      action={
        <Link href="/projects" className="flex items-center gap-1.5 rounded-md py-2 text-sm font-medium text-brand-orange hover:underline">
          All projects
          <ArrowUpRightIcon aria-hidden weight="bold" className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <ul className="-mx-2 flex-1 divide-y divide-line">
        {projects.map(({ id, name, status, progress }) => (
          <li key={id}>
            <Link href={`/projects/${id}`} className="block rounded-lg px-2 py-3.5 -outline-offset-2 hover:bg-white/5">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words text-sm font-medium">{name}</span>
                <StatusBadge status={status} />
              </span>
              <span aria-hidden className="ticks mt-3 block h-3 bg-white/15">
                <span
                  className="grow block h-full bg-emerald-400"
                  style={{ width: `${progress.total && (progress.done / progress.total) * 100}%` }}
                />
              </span>
              <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
                <span>{progress.total ? `${progress.done} of ${progress.total} tasks done` : 'No tasks yet'}</span>
                {progress.late > 0 && <span className="font-medium text-red-400">{progress.late} late</span>}
                {progress.nextDueDate && <span>Next due {formats.day(progress.nextDueDate)}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
