'use client';

import React, { useState } from 'react';
import { TaskDto, TaskPriority, TaskStatus } from '@threebugs/types';
import { Button, Dialog, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { COLUMNS } from '../columns';
import { TaskFormValues, useDeleteTask, useSaveTask } from '../hooks/use-tasks';
import { PRIORITY_LABELS } from './task-card';

interface TaskDialogProps {
  projectId: string;
  /** The task to edit. Leave out to create one. */
  task?: TaskDto;
  status: TaskStatus;
  readOnly: boolean;
  onClose: () => void;
}

export function TaskDialog({ projectId, task, status, readOnly, onClose }: TaskDialogProps) {
  const save = useSaveTask(projectId, task?.id);
  const remove = useDeleteTask(projectId);
  const [values, setValues] = useState<TaskFormValues>({
    title: task?.title ?? '',
    description: task?.description ?? '',
    status,
    priority: task?.priority ?? TaskPriority.MEDIUM,
    dueDate: task?.dueDate ? String(task.dueDate).slice(0, 10) : '',
  });
  const isBusy = save.isPending || remove.isPending;

  const bind = (name: keyof TaskFormValues) => ({
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({ ...values, title: values.title.trim() }, { onSuccess: onClose });
  };

  const handleDelete = () => {
    if (task && window.confirm(`Delete "${task.title}"? This cannot be undone.`)) {
      remove.mutate(task.id, { onSuccess: onClose });
    }
  };

  return (
    <Dialog title={readOnly ? 'Task' : task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={readOnly} className="space-y-4">
          <Field label="Title">
            <input required pattern=".*\S.*" title="Write a title" {...bind('title')} />
          </Field>
          <Field label="Description">
            <textarea rows={4} {...bind('description')} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Status">
              <select {...bind('status')}>
                {COLUMNS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select {...bind('priority')}>
                {Object.values(TaskPriority).map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Due date">
            <input type="date" {...bind('dueDate')} />
          </Field>
        </fieldset>
        <ErrorMessage error={save.error ?? remove.error} />
        <div className="flex flex-wrap justify-end gap-3">
          {task && !readOnly && (
            <Button type="button" variant="danger" disabled={isBusy} onClick={handleDelete} className="mr-auto">
              Delete
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={onClose}>
            {readOnly ? 'Close' : 'Cancel'}
          </Button>
          {!readOnly && (
            <Button type="submit" disabled={isBusy}>
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
