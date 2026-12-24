import React from 'react';
import { PageHeader } from '@/features/shell';
import { NewProjectButton } from './new-project-button';
import { ProjectList } from './project-list';

export function ProjectsPageContent() {
  return (
    <>
      <PageHeader label="Work" title="Projects">
        <NewProjectButton />
      </PageHeader>
      <ProjectList limit={12} showPages />
    </>
  );
}
