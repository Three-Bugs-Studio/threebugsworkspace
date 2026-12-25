'use client';

import React from 'react';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { Button, ErrorMessage, inputStyles, listMotion } from '@threebugs/ui';
import { useAddDependency, useRemoveDependency, useTasks } from '../hooks/use-tasks';

interface TaskDependenciesProps {
  projectId: string;
  task: TaskDto;
  readOnly: boolean;
}

/** The tasks that must be done before this one. Changes are saved at once. */
export function TaskDependencies({ projectId, task, readOnly }: TaskDependenciesProps) {
  const { data: tasks = [] } = useTasks(projectId);
  const add = useAddDependency(projectId, task.id);
  const remove = useRemoveDependency(projectId, task.id);
  const dependencies = task.dependencies ?? [];
  const others = tasks.filter(
    ({ id }) => id !== task.id && !dependencies.some(({ dependsOnTaskId }) => dependsOnTaskId === id),
  );

  if (readOnly && dependencies.length === 0) return null;
  return (
    <section aria-label="Waits for" className="space-y-3">
      <h3 className="font-semibold">Waits for</h3>
      <ul ref={listMotion} className="space-y-2 text-sm">
        {dependencies.map(({ dependsOnTaskId, dependsOnTask }) => (
          <li key={dependsOnTaskId} className="flex items-center justify-between gap-3">
            <span className="min-w-0 break-words">
              {dependsOnTask?.title}
              <span className="text-text-muted">{dependsOnTask?.status === TaskStatus.DONE ? ' (done)' : ''}</span>
            </span>
            {!readOnly && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={remove.isPending}
                aria-label={`Do not wait for ${dependsOnTask?.title}`}
                onClick={() => remove.mutate(dependsOnTaskId)}
              >
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && others.length > 0 && (
        <select
          aria-label="Add a task that must be done first"
          value=""
          disabled={add.isPending}
          onChange={(event) => add.mutate(event.target.value)}
          className={inputStyles}
        >
          <option value="">Add a task that must be done first…</option>
          {others.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      )}
      <ErrorMessage error={add.error ?? remove.error} />
    </section>
  );
}
