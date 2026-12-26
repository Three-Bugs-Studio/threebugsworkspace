'use client';

import React, { useState } from 'react';
import { TaskDto, TaskPriority, TaskStatus, UserRole } from '@threebugs/types';
import { Button, closeDialog, confirm, Dialog, ErrorMessage, toast } from '@threebugs/ui';
import {
  TaskFormValues,
  useDeleteTask,
  useCreateTask,
  useLabels,
  useProjectPeople,
  useUpdateTask,
} from '../hooks/use-tasks';
import { TaskApproval } from './task-approval';
import { TaskComments } from './task-comments';
import { TaskDependencies } from './task-dependencies';
import { TaskFormFields } from './task-form-fields';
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

/** Shows one task with its talk and history, or an empty form for a new one. */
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
        <TaskFormFields values={values} setValues={setValues} assignees={assignees} labels={labels} readOnly={readOnly} />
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
