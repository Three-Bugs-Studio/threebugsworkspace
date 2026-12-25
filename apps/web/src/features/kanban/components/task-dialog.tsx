'use client';

import React, { useState } from 'react';
import { TaskDto, TaskPriority, TaskStatus, UserRole } from '@threebugs/types';
import { Button, checkboxStyles, closeDialog, confirm, Dialog, ErrorMessage, Field, inputStyles, toast } from '@threebugs/ui';
import { COLUMNS } from '../columns';
import {
  TaskFormValues,
  useDeleteTask,
  useCreateTask,
  useLabels,
  useProjectPeople,
  useUpdateTask,
} from '../hooks/use-tasks';
import { LabelChip } from './label-chip';
import { PRIORITY_LABELS } from './task-card';
import { TaskApproval } from './task-approval';
import { TaskComments } from './task-comments';
import { TaskDependencies } from './task-dependencies';
import { TaskHistory } from './task-history';

interface TaskDialogProps {
  projectId: string;
  /** The task to edit. Leave out to create one. */
  task?: TaskDto;
  status: TaskStatus;
  readOnly: boolean;
  onClose: () => void;
}

const toFormValues = (status: TaskStatus, task?: TaskDto): TaskFormValues => ({
  title: task?.title ?? '',
  description: task?.description ?? '',
  status,
  priority: task?.priority ?? TaskPriority.MEDIUM,
  startDate: task?.startDate ? String(task.startDate).slice(0, 10) : '',
  dueDate: task?.dueDate ? String(task.dueDate).slice(0, 10) : '',
  assigneeId: task?.assigneeId ?? '',
  isInternal: task?.isInternal ?? false,
  labelIds: task?.labels?.map(({ id }) => id) ?? [],
});

export function TaskDialog({ projectId, task, status, readOnly, onClose }: TaskDialogProps) {
  const create = useCreateTask(projectId);
  const update = useUpdateTask(projectId, task?.id ?? '');
  const save = task ? update : create;
  const remove = useDeleteTask(projectId);
  const [initial] = useState(() => toFormValues(status, task));
  const [draft, setValues] = useState(initial);
  // A client approves what is shown here, so it must follow the changes of the studio.
  const values = readOnly ? toFormValues(status, task) : draft;
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const { data: people = [], error: peopleError } = useProjectPeople(projectId);
  const { data: labels = task?.labels ?? [], error: labelsError } = useLabels(!readOnly);
  const team = people.filter(({ role }) => role !== UserRole.CLIENT);
  // Until the list is there, the select still needs an option for the current person.
  const assignees = task?.assignee && people.length === 0 ? [task.assignee] : team;
  const isBusy = save.isPending || remove.isPending;

  const bind = (name: Exclude<keyof TaskFormValues, 'isInternal' | 'labelIds'>) => ({
    value: values[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });

  const toggleLabel = (id: string) =>
    setValues((current) => ({
      ...current,
      labelIds: current.labelIds.includes(id)
        ? current.labelIds.filter((labelId) => labelId !== id)
        : [...current.labelIds, id],
    }));

  const close = (message: string) => {
    onClose();
    toast(message);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    // Someone may have deleted a label while this was open.
    const labelIds = values.labelIds.filter((id) => labels.some((label) => label.id === id));
    const next = { ...values, title: values.title.trim(), labelIds };
    if (!task) {
      create.mutate(next, { onSuccess: () => close('Task added') });
      return;
    }
    // Only what was changed here, so that a change somebody else made in the meantime stays.
    const changes = Object.entries(next).filter(
      ([name, value]) => String(value) !== String(initial[name as keyof TaskFormValues]),
    );
    update.mutate(Object.fromEntries(changes), { onSuccess: () => close('Task saved') });
  };

  const handleDelete = async () => {
    if (task && (await confirm({ title: `Delete "${task.title}"?`, text: 'This cannot be undone.', action: 'Delete' }))) {
      remove.mutate(task.id, { onSuccess: () => close('Task deleted') });
    }
  };

  return (
    <Dialog
      title={task ? `TASK-${task.number}` : 'New task'}
      onClose={onClose}
      isWide={Boolean(task)}
    >
      {task && <TaskApproval projectId={projectId} task={task} isClient={readOnly} />}
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={readOnly} className="space-y-4">
          <Field label="Title">
            <input required pattern=".*\S.*" title="Write a title" {...bind('title')} />
          </Field>
          <Field label="Description">
            <textarea rows={4} {...bind('description')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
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
            <Field label="Assigned to">
              <select {...bind('assigneeId')}>
                <option value="">Nobody</option>
                {assignees.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start date">
              <input type="date" max={values.dueDate} {...bind('startDate')} />
            </Field>
            <Field label="Due date">
              <input type="date" min={values.startDate} {...bind('dueDate')} />
            </Field>
          </div>
          {!readOnly && labels.length > 0 && (
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Labels</legend>
              <div className="flex flex-wrap gap-x-6">
                {labels.map((label) => (
                  <label
                    key={label.id}
                    className="flex min-h-11 max-w-full cursor-pointer items-center gap-2 sm:min-h-9 [&>span]:transition-colors [&:has(:checked)>span]:border-brand-orange [&:has(:checked)>span]:bg-brand-orange/15"
                  >
                    <input
                      type="checkbox"
                      checked={values.labelIds.includes(label.id)}
                      onChange={() => toggleLabel(label.id)}
                      className={checkboxStyles}
                    />
                    <LabelChip label={label} />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {!readOnly && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm sm:min-h-9">
              <input
                type="checkbox"
                checked={values.isInternal}
                onChange={(event) =>
                  setValues((current) => ({ ...current, isInternal: event.target.checked }))
                }
                className={checkboxStyles}
              />
              Internal: hide this task from clients
            </label>
          )}
        </fieldset>
        <ErrorMessage error={save.error ?? remove.error ?? peopleError ?? labelsError} />
        <div className="flex flex-wrap justify-end gap-3">
          {task && !readOnly && (
            <Button
              type="button"
              variant="danger"
              isLoading={remove.isPending}
              disabled={isBusy}
              onClick={handleDelete}
              className="mr-auto"
            >
              Delete
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={closeDialog}>
            {readOnly ? 'Close' : 'Cancel'}
          </Button>
          {!readOnly && (
            <Button type="submit" isLoading={save.isPending} disabled={isBusy}>
              Save
            </Button>
          )}
        </div>
      </form>
      {task && (
        <div className="mt-6 space-y-6 border-t border-line pt-6">
          <TaskDependencies projectId={projectId} task={task} readOnly={readOnly} />
          <TaskComments
            projectId={projectId}
            taskId={task.id}
            people={task.isInternal ? team : people}
          />
          <details onToggle={(event) => setIsHistoryOpen(event.currentTarget.open)}>
            <summary className="mb-2 cursor-pointer rounded-md py-2.5 font-semibold">History</summary>
            {isHistoryOpen && <TaskHistory projectId={projectId} taskId={task.id} />}
          </details>
        </div>
      )}
    </Dialog>
  );
}
