'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRightIcon } from '@phosphor-icons/react/ssr';
import { DashboardDto } from '@threebugs/types';
import { DashboardCard } from './dashboard-card';
import { ProgressBar } from './progress-bar';
import { StatusBadge } from './status-badge';

export function ProjectProgress({ projects }: { projects: DashboardDto['projects'] }) {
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
              <ProgressBar progress={progress} />
            </Link>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
