import React from 'react';
import { DashboardDto, TaskStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { COLUMNS } from '@/features/kanban/columns';
import { DashboardCard } from './dashboard-card';

const STROKES: Record<TaskStatus, string> = {
  [TaskStatus.TODO]: 'stroke-zinc-500',
  [TaskStatus.IN_PROGRESS]: 'stroke-blue-400',
  [TaskStatus.IN_REVIEW]: 'stroke-purple-400',
  [TaskStatus.DONE]: 'stroke-emerald-400',
};

/** Space between two pieces, in percent of the ring. */
const GAP = 1.5;

export function StatusRing({ counts, late }: { counts: DashboardDto['taskCounts']; late: number }) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  let offset = 0;
  const pieces = COLUMNS.flatMap(({ id }) => {
    const share = total && (counts[id] / total) * 100;
    const piece = { id, share, offset };
    offset += share;
    return share > 0 ? [piece] : [];
  });

  return (
    <DashboardCard id="statuses" title="Tasks by status" index={3}>
      <div className="flex flex-1 flex-wrap items-center justify-center gap-x-6 gap-y-5">
        <div className="relative grid h-36 w-36 shrink-0 place-items-center">
          <svg aria-hidden viewBox="0 0 100 100" fill="none" strokeWidth="13" className="absolute inset-0 -rotate-90">
            <circle cx="50" cy="50" r="43" className="stroke-white/10" />
            {pieces.map(({ id, share, offset: start }) => (
              <circle
                key={id}
                cx="50"
                cy="50"
                r="43"
                pathLength="100"
                strokeDasharray={`${pieces.length > 1 ? Math.max(share - GAP, 0.5) : 100} 100`}
                transform={`rotate(${start * 3.6} 50 50)`}
                className={cn('draw', STROKES[id])}
              />
            ))}
          </svg>
          <p className="text-center">
            <strong className="block text-3xl font-semibold tabular-nums">{total}</strong>
            <span className="text-xs text-text-muted">{total === 1 ? 'task' : 'tasks'}</span>
          </p>
        </div>
        <dl className="min-w-32 flex-1 space-y-2.5 text-sm">
          {COLUMNS.map(({ id, label, color }) => (
            <div key={id} className="flex items-center gap-2.5">
              <span aria-hidden className={cn('h-2.5 w-2.5 rounded-full', color)} />
              <dt className="flex-1 text-text-muted">{label}</dt>
              <dd className="font-semibold tabular-nums">{counts[id]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-5 rounded-xl border border-line bg-white/5 p-3 text-sm text-text-muted">
        {late > 0 ? (
          <>
            <strong className="font-semibold text-red-400">{late} late.</strong> Look for the red dots in the calendar.
          </>
        ) : (
          'No open task is late.'
        )}
      </p>
    </DashboardCard>
  );
}
