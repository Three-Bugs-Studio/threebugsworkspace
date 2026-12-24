'use client';

import React, { useMemo, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { TaskStatus } from '@threebugs/types';
import { Button, cn, ErrorMessage } from '@threebugs/ui';
import { useKanbanSocket } from '../hooks/use-kanban-socket';
import { useMoveTask, useRescheduleTask, useTasks } from '../hooks/use-tasks';
import { KanbanBoard } from './kanban-board';
import { LabelChip } from './label-chip';
import { LabelsDialog } from './labels-dialog';
import { RecurringDialog } from './recurring-dialog';
import { TaskDialog } from './task-dialog';
import { Timeline } from './timeline';

export function ProjectTasks({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const { data: tasks, error, isPending, refetch } = useTasks(projectId);
  const { isLive, onlineUsers } = useKanbanSocket(projectId);
  const move = useMoveTask(projectId);
  const reschedule = useRescheduleTask(projectId);
  const pathname = usePathname();
  // In the address, so that a notification can link to a task.
  const taskId = useSearchParams().get('task');
  const [newStatus, setNewStatus] = useState<TaskStatus | null>(null);
  const [view, setView] = useState<'Board' | 'Timeline'>('Board');
  const [isRecurringOpen, setIsRecurringOpen] = useState(false);
  const [isManagingLabels, setIsManagingLabels] = useState(false);
  const [filter, setFilter] = useState<string[]>([]);

  const labels = useMemo(
    () => [...new Map(tasks?.flatMap((task) => task.labels ?? []).map((label) => [label.id, label])).values()],
    [tasks],
  );
  const visibleTasks = useMemo(() => {
    // A label that is on no task any more cannot be switched off, so it must not filter.
    const active = filter.filter((id) => labels.some((label) => label.id === id));
    return active.length === 0 ? tasks : tasks?.filter((task) => task.labels?.some(({ id }) => active.includes(id)));
  }, [tasks, labels, filter]);

  if (isPending) {
    return <p role="status" className="font-mono text-sm text-text-muted">Loading tasks…</p>;
  }
  // Keep showing the board when only a background reload failed.
  if (!tasks || !visibleTasks) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  const openTask = tasks.find(({ id }) => id === taskId);
  const open = ({ id }: { id: string }) => window.history.pushState(null, '', `?task=${id}`);
  const toggleFilter = (id: string) =>
    setFilter((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]));

  return (
    <section aria-label="Tasks" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-text-muted">
        <span className={`h-2 w-2 rounded-full ${isLive ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
        {isLive ? `Live: ${onlineUsers.map((user) => user.name).join(', ')}` : 'Live updates are off, connecting…'}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="View" className="flex gap-1">
          {(['Board', 'Timeline'] as const).map((name) => (
            <Button
              key={name}
              type="button"
              size="sm"
              variant={name === view ? 'secondary' : 'ghost'}
              aria-pressed={name === view}
              onClick={() => setView(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        {canEdit && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setIsRecurringOpen(true)}>
            Recurring tasks
          </Button>
        )}
      </div>
      {(labels.length > 0 || canEdit) && (
        <div role="group" aria-label="Filter by label" className="flex flex-wrap items-center gap-2">
          {labels.map((label) => {
            const isActive = filter.includes(label.id);
            return (
              <button
                key={label.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => toggleFilter(label.id)}
                className={cn('max-w-full rounded-sm', isActive && 'bg-brand-orange/20 ring-1 ring-brand-orange')}
              >
                <LabelChip label={label} />
              </button>
            );
          })}
          {canEdit && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsManagingLabels(true)}>
              Edit labels
            </Button>
          )}
        </div>
      )}
      {taskId && !openTask && (
        <p role="status" className="text-sm text-text-muted">
          This task was deleted, or you cannot see it any more.
        </p>
      )}
      <ErrorMessage error={move.error ?? reschedule.error} />
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {view === 'Board' ? (
        <KanbanBoard
          initialTasks={visibleTasks}
          canEdit={canEdit}
          onMoveTask={(id, targetStatus, targetPosition) => move.mutateAsync({ id, targetStatus, targetPosition })}
          onTaskClick={open}
          onCreateTaskClick={setNewStatus}
        />
      ) : (
        <Timeline
          tasks={visibleTasks}
          canEdit={canEdit}
          onOpen={open}
          onChange={(id, dates) => reschedule.mutateAsync({ id, ...dates })}
        />
      )}
      {openTask && (
        <TaskDialog
          key={openTask.id}
          projectId={projectId}
          task={openTask}
          status={openTask.status}
          readOnly={!canEdit}
          onClose={() => window.history.replaceState(null, '', pathname)}
        />
      )}
      {newStatus && (
        <TaskDialog projectId={projectId} status={newStatus} readOnly={false} onClose={() => setNewStatus(null)} />
      )}
      {isRecurringOpen && <RecurringDialog projectId={projectId} onClose={() => setIsRecurringOpen(false)} />}
      {isManagingLabels && <LabelsDialog projectId={projectId} onClose={() => setIsManagingLabels(false)} />}
    </section>
  );
}
