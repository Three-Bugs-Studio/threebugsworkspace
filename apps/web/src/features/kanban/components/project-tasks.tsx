'use client';

import React, { useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { RepeatIcon, TagIcon } from '@phosphor-icons/react/ssr';
import { TaskStatus } from '@threebugs/types';
import { Button, cn, EmptyState, ErrorMessage, Loading, Segmented } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { useKanbanSocket } from '../hooks/use-kanban-socket';
import { useTaskFilter } from '../hooks/use-task-filter';
import { useMoveTask, useRescheduleTask, useTasks } from '../hooks/use-tasks';
import { KanbanBoard } from './kanban-board';
import { LabelsDialog } from './labels-dialog';
import { RecurringDialog } from './recurring-dialog';
import { TaskDialog } from './task-dialog';
import { TaskFilters } from './task-filters';
import { Timeline } from './timeline';

const VIEWS = ['Board', 'Timeline'] as const;

export function ProjectTasks({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const { data: tasks, error, isPending, refetch } = useTasks(projectId);
  const { isLive, onlineUsers } = useKanbanSocket(projectId);
  const move = useMoveTask(projectId);
  const reschedule = useRescheduleTask(projectId);
  const pathname = usePathname();
  // In the address, so that a notification can link to a task.
  const taskId = useSearchParams().get('task');
  const [newStatus, setNewStatus] = useState<TaskStatus | null>(null);
  const [view, setView] = useState<(typeof VIEWS)[number]>('Board');
  const [isRecurringOpen, setIsRecurringOpen] = useState(false);
  const [isManagingLabels, setIsManagingLabels] = useState(false);
  const { data: me } = useMe();
  // Nothing is assigned to clients, so they have no tasks of their own.
  const filter = useTaskFilter(tasks, canEdit ? me?.id : undefined);
  const { visibleTasks } = filter;

  if (isPending) {
    return <Loading label="Loading tasks…" />;
  }
  // Keep showing the board when only a background reload failed.
  if (!tasks || !visibleTasks) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  const openTask = tasks.find(({ id }) => id === taskId);
  const open = ({ id }: { id: string }) => window.history.pushState(null, '', `?task=${id}`);

  return (
    <section aria-label="Tasks" className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
        <p className="flex min-w-0 items-center gap-2 text-xs text-text-muted">
          <span
            className={cn(
              'h-2 w-2 shrink-0 rounded-full',
              isLive ? 'bg-emerald-400' : 'bg-zinc-600',
            )}
          />
          {isLive
            ? `Here now: ${onlineUsers.map((user) => user.name).join(', ')}`
            : 'Live updates are off, connecting…'}
        </p>
        {canEdit && (
          <div className="flex gap-2 sm:ml-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsManagingLabels(true)}
            >
              <TagIcon weight="duotone" aria-hidden className="h-4 w-4" />
              Labels
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsRecurringOpen(true)}
            >
              <RepeatIcon weight="duotone" aria-hidden className="h-4 w-4" />
              Recurring tasks
            </Button>
          </div>
        )}
      </div>
      {tasks.length > 0 && <TaskFilters state={filter} myId={canEdit ? me?.id : undefined} total={tasks.length} />}
      {taskId && !openTask && (
        <p role="status" className="text-sm text-text-muted">
          This task was deleted, or you cannot see it any more.
        </p>
      )}
      <ErrorMessage error={move.error ?? reschedule.error} />
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {filter.isActive && visibleTasks.length === 0 ? (
        <EmptyState title="No task fits" text="Try another word or person, or clear the filter." />
      ) : view === 'Board' ? (
        <KanbanBoard
          initialTasks={visibleTasks}
          canEdit={canEdit}
          onMoveTask={(id, targetStatus, targetPosition) =>
            move.mutateAsync({ id, targetStatus, targetPosition })
          }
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
        <TaskDialog
          projectId={projectId}
          status={newStatus}
          readOnly={false}
          onClose={() => setNewStatus(null)}
        />
      )}
      {isRecurringOpen && (
        <RecurringDialog projectId={projectId} onClose={() => setIsRecurringOpen(false)} />
      )}
      {isManagingLabels && (
        <LabelsDialog projectId={projectId} onClose={() => setIsManagingLabels(false)} />
      )}
    </section>
  );
}
