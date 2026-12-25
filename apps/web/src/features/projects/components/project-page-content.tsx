'use client';

import React, { useState } from 'react';
import { Button, ErrorMessage } from '@threebugs/ui';
import { useCanEdit, useCanManagePeople } from '@/features/auth';
import { ProjectTasks } from '@/features/kanban';
import { PageHeader } from '@/features/shell';
import { useProjectDetail } from '../hooks/use-projects';
import { ConnectionsDialog } from './connections-dialog';
import { ProjectDialog } from './project-dialog';
import { StatusBadge } from './status-badge';

export function ProjectPageContent({ projectId }: { projectId: string }) {
  const { data: project, error, isPending, refetch } = useProjectDetail(projectId);
  const canEdit = useCanEdit();
  const canConnect = useCanManagePeople();
  const [isEditing, setIsEditing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  if (isPending) {
    return <p role="status" className="font-mono text-sm text-text-muted">Loading…</p>;
  }
  // Keep showing the page when only a background reload failed.
  if (!project) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  return (
    <>
      <PageHeader label="Project" title={project.name} description={project.description}>
        <StatusBadge status={project.status} />
        {canConnect && (
          <Button type="button" variant="secondary" onClick={() => setIsConnecting(true)}>
            Connections
          </Button>
        )}
        {canEdit && (
          <Button type="button" variant="secondary" onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        )}
      </PageHeader>
      <ProjectTasks projectId={projectId} canEdit={canEdit} />
      {isConnecting && <ConnectionsDialog projectId={projectId} onClose={() => setIsConnecting(false)} />}
      {isEditing && <ProjectDialog project={project} onClose={() => setIsEditing(false)} />}
    </>
  );
}
