'use client';

import React, { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { TrendDownIcon, TrendUpIcon } from '@phosphor-icons/react/ssr';
import { cn, ErrorMessage, Segmented } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { api } from '@/lib/api';
import { DashboardCard } from './dashboard-card';

const DAY = 24 * 60 * 60 * 1000;
const VIEWS = {
  '7 days': { bars: 7, size: 1 },
  '8 weeks': { bars: 8, size: 7 },
};

/** Finished tasks, next to as many days before. Only the studio may ask for these numbers. */
export function FinishedChart({ today }: { today: string }) {
  const formats = useFormats();
  const [view, setView] = useState<keyof typeof VIEWS>('7 days');
  const { bars, size } = VIEWS[view];
  const length = bars * size;
  const from = new Date(Date.parse(today) - (2 * length - 1) * DAY).toISOString().slice(0, 10);
  const { data, error, refetch } = useQuery({
    queryKey: ['analytics', { from, to: today }],
    queryFn: () => api.analytics({ from, to: today }),
    refetchOnMount: 'always',
    placeholderData: keepPreviousData,
  });

  // While the other view loads, the old numbers do not fit the new bars.
  const days = data?.days.length === 2 * length ? data.days : null;
  const sum = (start: number, end: number) =>
    days?.slice(start, end).reduce((total, { completed }) => total + completed, 0) ?? 0;
  const previous = sum(0, length);
  const current = sum(length, 2 * length);
  const change = previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
  const groups = Array.from({ length: bars }, (_, index) => {
    const start = length + index * size;
    return { date: days?.[start].date, value: sum(start, start + size) };
  });
  const top = Math.max(1, ...groups.map(({ value }) => value));
  const Trend = change !== null && change < 0 ? TrendDownIcon : TrendUpIcon;

  return (
    <DashboardCard
      id="finished"
      title="Finished tasks"
      index={0}
      className="md:col-span-2"
      action={
        <Segmented label="Period" options={Object.keys(VIEWS) as (keyof typeof VIEWS)[]} value={view} onChange={setView} />
      }
    >
      {error ? (
        <ErrorMessage error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <p className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
            {days && (
              <>
                <strong className="text-4xl font-semibold tabular-nums text-text-light">{current}</strong>
                {change !== null && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
                      change < 0 ? 'bg-amber-500/10 text-amber-300' : 'bg-emerald-500/10 text-emerald-300',
                    )}
                  >
                    <Trend aria-hidden weight="bold" className="h-3.5 w-3.5" />
                    {change > 0 && '+'}
                    {change}%
                  </span>
                )}
                <span>
                  {previous} in the {view} before
                </span>
              </>
            )}
          </p>
          <ol key={view} className="mt-4 grid min-h-52 flex-1 auto-cols-fr grid-flow-col gap-1.5 sm:gap-3">
            {groups.map(({ date, value }, index) => {
              const isLast = index === bars - 1;
              return (
                <li key={index} className="flex min-w-0 flex-col text-center">
                  {date && (
                    <>
                      <span className="order-last mt-2 whitespace-nowrap text-[0.6875rem] text-text-muted sm:text-xs">
                        {size > 1 && <span className="sr-only">Week from </span>}
                        {isLast && size === 1 ? 'Today' : formats.day(date)}
                      </span>
                      <span className="flex flex-1 flex-col justify-end">
                        <span className={cn('mb-1.5 text-xs font-semibold tabular-nums', value === 0 && 'text-text-muted')}>
                          {value}
                          <span className="sr-only"> finished</span>
                        </span>
                        <span
                          aria-hidden
                          style={{ height: `${(value / top) * 85}%`, '--i': index } as React.CSSProperties}
                          className={cn(
                            'grow-up min-h-1.5 rounded-lg border',
                            isLast ? 'border-brand-orange bg-brand-orange' : 'hatch border-line bg-white/5',
                          )}
                        />
                      </span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </DashboardCard>
  );
}
