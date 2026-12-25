'use client';

import React from 'react';
import Link from 'next/link';
import { useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { NewProjectButton } from './new-project-button';
import { ProjectList } from './project-list';

export function DashboardPageContent() {
  const { data: me } = useMe();

  return (
    <>
      <PageHeader label="Dashboard" title={`Hi, ${me?.name}`}>
        <NewProjectButton />
      </PageHeader>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Newest projects</h2>
        <Link href="/projects" className="rounded-md py-2.5 text-sm font-medium text-brand-orange hover:underline">
          All projects
        </Link>
      </div>
      <ProjectList limit={3} />
    </>
  );
}
