'use client';

import React, { useState } from 'react';
import { LabelDto } from '@threebugs/types';
import { Button, closeDialog, confirm, Dialog, ErrorMessage, Field, inputStyles, listMotion } from '@threebugs/ui';
import { useCreateLabel, useDeleteLabel, useLabels } from '../hooks/use-tasks';
import { LabelChip } from './label-chip';

export function LabelsDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const { data: labels, error, refetch } = useLabels(true);
  const create = useCreateLabel(projectId);
  const remove = useDeleteLabel(projectId);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#ff6a00');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    create.mutate({ name, color }, { onSuccess: () => setName('') });
  };

  const handleDelete = async (label: LabelDto) => {
    if (await confirm({ title: `Delete the label "${label.name}"?`, text: 'It comes off every task, and the tasks stay.', action: 'Delete' })) {
      remove.mutate(label.id);
    }
  };

  return (
    <Dialog title="Labels" onClose={onClose}>
      <div className="space-y-6">
        <ErrorMessage error={error} onRetry={() => refetch()} />
        {labels?.length === 0 && <p className="text-sm text-text-muted">No labels yet. Your whole studio shares them.</p>}
        <ul ref={listMotion} className="divide-y divide-line">
          {labels?.map((label) => (
            <li key={label.id} className="flex items-center justify-between gap-3 py-2">
              <LabelChip label={label} />
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={remove.isPending}
                aria-label={`Delete label ${label.name}`}
                onClick={() => handleDelete(label)}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
        <form onSubmit={handleSubmit} className="space-y-4 border-t border-line pt-6">
          <div className="grid grid-cols-[1fr_5rem] gap-4">
            <Field label="New label">
              <input
                required
                pattern=".*\S.*"
                title="Write a name"
                maxLength={30}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputStyles}
              />
            </Field>
            <Field label="Color">
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="h-11 w-full cursor-pointer rounded-md border border-field bg-bg-dark p-1 sm:h-10"
              />
            </Field>
          </div>
          <ErrorMessage error={create.error ?? remove.error} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={closeDialog}>
              Close
            </Button>
            <Button type="submit" isLoading={create.isPending}>
              Add label
            </Button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
