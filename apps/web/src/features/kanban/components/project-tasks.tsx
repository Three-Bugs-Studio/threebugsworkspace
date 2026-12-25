'use client';

import React, { useMemo, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { RepeatIcon, TagIcon, XIcon } from '@phosphor-icons/react/ssr';
import { TaskStatus } from '@threebugs/types';
import { Button, cn, ErrorMessage, Loading, Segmented } from '@threebugs/ui';
import { useKanbanSocket } from '../hooks/use-kanban-socket';
import { useMoveTask, useRescheduleTask, useTasks } from '../hooks/use-tasks';
import { KanbanBoard } from './kanban-board';
import { LabelsDialog } from './labels-dialog';
import { RecurringDialog } from './recurring-dialog';
import { TaskDialog } from './task-dialog';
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
  const [filter, setFilter] = useState<string[]>([]);

  // Sorted, so that the filters stay in place when a task moves.
  const labels = useMemo(
    () =>
      [
        ...new Map(
          tasks?.flatMap((task) => task.labels ?? []).map((label) => [label.id, label]),
        ).values(),
      ].sort((a, b) => a.name.localeCompare(b.name)),
    [tasks],
  );
  const visibleTasks = useMemo(() => {
    // A label that is on no task any more cannot be switched off, so it must not filter.
    const active = filter.filter((id) => labels.some((label) => label.id === id));
    return active.length === 0
      ? tasks
      : tasks?.filter((task) => task.labels?.some(({ id }) => active.includes(id)));
  }, [tasks, labels, filter]);

  if (isPending) {
    return <Loading label="Loading tasks…" />;
  }
  // Keep showing the board when only a background reload failed.
  if (!tasks || !visibleTasks) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  const openTask = tasks.find(({ id }) => id === taskId);
  const open = ({ id }: { id: string }) => window.history.pushState(null, '', `?task=${id}`);
  const toggleFilter = (id: string) =>
    setFilter((current) =>
      current.includes(id) ? current.filter((other) => other !== id) : [...current, id],
    );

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
      {labels.length > 0 && (
        <div
          role="group"
          aria-label="Filter by label"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-sm text-text-muted">Filter</span>
          {labels.map((label) => {
            const isActive = filter.includes(label.id);
            return (
              <button
                key={label.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => toggleFilter(label.id)}
                className={cn(
                  'inline-flex h-10 max-w-full items-center gap-2 rounded-full border border-field px-3 text-sm hover:bg-white/5 sm:h-8',
                  isActive && 'border-brand-orange bg-brand-orange/15',
                )}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: label.color }}
                />
                <span className="truncate">{label.name}</span>
                <span
                  aria-hidden
                  className={cn(
                    '-ml-2 flex w-0 overflow-hidden opacity-0 motion-safe:transition-all',
                    isActive && 'ml-0 w-3 opacity-100',
                  )}
                >
                  <XIcon weight="bold" className="h-3 w-3 shrink-0" />
                </span>
              </button>
            );
          })}
          {filter.length > 0 && (
            <Button type="button" variant="ghost" size="sm" className="swap" onClick={() => setFilter([])}>
              Clear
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
