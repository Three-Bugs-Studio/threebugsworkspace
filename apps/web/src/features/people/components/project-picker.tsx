'use client';

import React from 'react';
import { ErrorMessage } from '@threebugs/ui';
import { useProjects } from '@/features/projects';

interface ProjectPickerProps {
  selected: string[];
  onChange: (projectIds: string[]) => void;
}

export function ProjectPicker({ selected, onChange }: ProjectPickerProps) {
  // shortcut: offers the newest 100 projects, add a search field when a studio has more.
  const { data, error, isPending, refetch } = useProjects({ limit: 100 });

  return (
    <fieldset>
      <legend className="mb-1.5 font-mono text-xs uppercase tracking-wider text-text-muted">
        Projects this client can see
      </legend>
      {isPending && <p role="status" className="text-sm text-text-muted">Loading projects…</p>}
      {!data && <ErrorMessage error={error} onRetry={() => refetch()} />}
      {data?.data.length === 0 && (
        <p className="text-sm text-text-muted">You have no projects yet. Create one first, then share it here.</p>
      )}
      {data && data.data.length > 0 && (
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-sm border border-line bg-bg-dark p-2">
          {data.data.map(({ id, name }) => (
            <label key={id} className="flex cursor-pointer items-center gap-3 rounded-sm px-2 py-1.5 text-sm hover:bg-white/5">
              <input
                type="checkbox"
                checked={selected.includes(id)}
                onChange={(event) =>
                  onChange(event.target.checked ? [...selected, id] : selected.filter((other) => other !== id))
                }
                className="h-4 w-4 shrink-0 accent-brand-orange"
              />
              <span className="min-w-0 break-words">{name}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
