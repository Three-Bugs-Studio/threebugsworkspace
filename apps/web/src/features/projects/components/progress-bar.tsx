import React from 'react';
import { ProjectProgressDto } from '@threebugs/types';
import { useFormats } from '@/features/auth';

/** How far a project is, with its late tasks and the next due date. */
export function ProgressBar({ progress }: { progress: ProjectProgressDto }) {
  const formats = useFormats();

  return (
    <>
      <span aria-hidden className="ticks mt-3 block h-3 bg-white/15">
        <span
          className="grow block h-full bg-emerald-400"
          style={{ width: `${progress.total && (progress.done / progress.total) * 100}%` }}
        />
      </span>
      <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        <span>{progress.total ? `${progress.done} of ${progress.total} tasks done` : 'No tasks yet'}</span>
        {progress.late > 0 && <span className="font-medium text-red-400">{progress.late} late</span>}
        {progress.nextDueDate && <span>Next due {formats.day(progress.nextDueDate)}</span>}
      </span>
    </>
  );
}
