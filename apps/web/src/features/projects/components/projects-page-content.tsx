'use client';

import React, { useState } from 'react';
import { Button } from '@threebugs/ui';
import { useProjects } from '../hooks/use-projects';
import { ProjectList } from './project-list';
import { CreateProjectDialog } from './create-project-dialog';

export function ProjectsPageContent() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { data, isLoading } = useProjects({ page: 1, limit: 20 });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Projects</h1>
          <p className="text-sm text-gray-500 mt-1">Manage active workspace projects and deliverables.</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)}>New Project</Button>
      </div>

      <ProjectList projects={data?.data || []} isLoading={isLoading} />
      
      <CreateProjectDialog isOpen={isDialogOpen} onClose={() => setIsDialogOpen(false)} />
    </div>
  );
}
