'use client';

import React, { useState } from 'react';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { ErrorMessage } from '@threebugs/ui';
import { useKanbanSocket } from '../hooks/use-kanban-socket';
import { useMoveTask, useTasks } from '../hooks/use-tasks';
import { KanbanBoard } from './kanban-board';
import { TaskDialog } from './task-dialog';

export function ProjectTasks({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const { data: tasks, error, isPending, refetch } = useTasks(projectId);
  const { isLive, onlineUsers } = useKanbanSocket(projectId);
  const move = useMoveTask(projectId);
  const [open, setOpen] = useState<{ task?: TaskDto; status: TaskStatus } | null>(null);

  if (isPending) {
    return <p role="status" className="font-mono text-sm text-text-muted">Loading tasks…</p>;
  }
  // Keep showing the board when only a background reload failed.
  if (!tasks) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  return (
    <section aria-label="Tasks" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-text-muted">
        <span className={`h-2 w-2 rounded-full ${isLive ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
        {isLive ? `Live: ${onlineUsers.map((user) => user.name).join(', ')}` : 'Live updates are off, connecting…'}
      </div>
      <ErrorMessage error={move.error} />
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <KanbanBoard
        initialTasks={tasks}
        canEdit={canEdit}
        onMoveTask={(id, targetStatus, targetPosition) =>
          move.mutateAsync({ id, targetStatus, targetPosition })
        }
        onTaskClick={(task) => setOpen({ task, status: task.status })}
        onCreateTaskClick={(status) => setOpen({ status })}
      />
      {open && (
        <TaskDialog
          projectId={projectId}
          task={open.task}
          status={open.status}
          readOnly={!canEdit}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
