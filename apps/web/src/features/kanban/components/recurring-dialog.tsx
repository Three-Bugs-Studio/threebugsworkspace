'use client';

import React, { useState } from 'react';
import { Frequency, RecurringTaskDto, UserRole } from '@threebugs/types';
import { dayIn } from '@threebugs/utils';
import { Button, checkboxStyles, closeDialog, confirm, Dialog, ErrorMessage, Field, inputStyles, listMotion } from '@threebugs/ui';
import { useFormats, useMe } from '@/features/auth';
import {
  useCreateRecurringTask,
  useDeleteRecurringTask,
  useProjectPeople,
  useRecurringTasks,
  useSetRecurringActive,
} from '../hooks/use-tasks';

const FREQUENCY_LABELS: Record<Frequency, string> = {
  [Frequency.DAILY]: 'Every day',
  [Frequency.WEEKLY]: 'Every week',
  [Frequency.MONTHLY]: 'Every month',
};

export function RecurringDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const formats = useFormats();
  const { data: me } = useMe();
  const { data: templates, error, refetch } = useRecurringTasks(projectId);
  const { data: people = [] } = useProjectPeople(projectId);
  const create = useCreateRecurringTask(projectId);
  const setActive = useSetRecurringActive(projectId);
  const remove = useDeleteRecurringTask(projectId);
  const [empty] = useState({
    title: '',
    description: '',
    assigneeId: '',
    frequency: Frequency.WEEKLY,
    startOn: dayIn(new Date(), me?.organization?.timezone ?? undefined),
    isInternal: false,
  });
  const [values, setValues] = useState(empty);

  const bind = (name: Exclude<keyof typeof values, 'isInternal'>) => ({
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    create.mutate({ ...values, assigneeId: values.assigneeId || undefined }, { onSuccess: () => setValues(empty) });
  };

  const handleDelete = async (template: RecurringTaskDto) => {
    if (await confirm({ title: `Delete "${template.title}"?`, text: 'The tasks it created stay.', action: 'Delete' })) {
      remove.mutate(template.id);
    }
  };

  return (
    <Dialog title="Recurring tasks" isWide onClose={onClose}>
      <div className="space-y-6">
        <ErrorMessage error={error} onRetry={() => refetch()} />
        {templates?.length === 0 && (
          <p className="text-sm text-text-muted">Nothing repeats yet. The task is added to the board on each day.</p>
        )}
        <ul ref={listMotion} className="divide-y divide-line">
          {templates?.map((template) => (
            <li key={template.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1 basis-full sm:basis-48">
                <p className="break-words text-sm font-medium">{template.title}</p>
                <p className="text-xs text-text-muted">
                  {[
                    FREQUENCY_LABELS[template.frequency],
                    template.isActive ? `next on ${formats.day(template.nextRunOn)}` : 'off',
                    template.assignee?.name,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={setActive.isPending}
                aria-label={`Switch ${template.title} ${template.isActive ? 'off' : 'on'}`}
                onClick={() => setActive.mutate({ id: template.id, isActive: !template.isActive })}
              >
                {template.isActive ? 'Switch off' : 'Switch on'}
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={remove.isPending}
                aria-label={`Delete ${template.title}`}
                onClick={() => handleDelete(template)}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
        <ErrorMessage error={setActive.error ?? remove.error} />

        <form onSubmit={handleSubmit} className="space-y-4 border-t border-line pt-6">
          <Field label="New recurring task">
            <input required pattern=".*\S.*" title="Write a title" maxLength={200} {...bind('title')} />
          </Field>
          <Field label="Description">
            <textarea rows={2} maxLength={10_000} {...bind('description')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Repeats">
              <select {...bind('frequency')}>
                {Object.values(Frequency).map((frequency) => (
                  <option key={frequency} value={frequency}>
                    {FREQUENCY_LABELS[frequency]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="First day">
              <input required type="date" {...bind('startOn')} />
            </Field>
            <Field label="Assigned to">
              <select {...bind('assigneeId')}>
                <option value="">Nobody</option>
                {people
                  .filter(({ role }) => role !== UserRole.CLIENT)
                  .map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm sm:min-h-9">
            <input
              type="checkbox"
              checked={values.isInternal}
              onChange={(event) => setValues((current) => ({ ...current, isInternal: event.target.checked }))}
              className={checkboxStyles}
            />
            Internal: hide these tasks from clients
          </label>
          <ErrorMessage error={create.error} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={closeDialog}>
              Close
            </Button>
            <Button type="submit" isLoading={create.isPending}>
              Add
            </Button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
