'use client';

import React, { useState } from 'react';
import { AnalyticsDto } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { useFormats } from '@/features/auth';

type Day = AnalyticsDto['days'][number];

/** Three round steps that reach the biggest value. */
function toTicks(max: number): number[] {
  const rough = Math.max(max, 1) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((each) => each * power).find((each) => each >= rough) ?? 1);
  return [0, step, step * 2, step * 3];
}

const toPath = (days: Day[], read: (day: Day) => number | null, top: number) =>
  days
    .flatMap((day, index) => {
      const value = read(day);
      return value === null ? [] : [`${index + 0.5} ${top - value}`];
    })
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point}`)
    .join('');

interface DayChartProps {
  title: string;
  description: string;
  days: Day[];
  /** Bars of completed tasks, or a line of open ones next to the plan. */
  kind: 'completed' | 'open';
}

export function DayChart({ title, description, days, kind }: DayChartProps) {
  const formats = useFormats();
  const [active, setActive] = useState<number | null>(null);
  const isBars = kind === 'completed';
  const ticks = toTicks(Math.max(...days.map((day) => (isBars ? day.completed : Math.max(day.open ?? 0, day.planned)))));
  const top = ticks[ticks.length - 1];
  const day = active === null ? undefined : days[active];
  const labels = [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])];

  const handleMove = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * days.length);
    setActive(Math.min(Math.max(index, 0), days.length - 1));
  };
  const handleKey = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((current) => Math.min(Math.max((current ?? -1) + step, 0), days.length - 1));
  };

  return (
    <section aria-label={title} className="min-w-0 border border-line bg-bg-card p-4 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-text-muted">{description}</p>
      {!isBars && (
        <div className="mt-3 flex gap-4 text-xs text-text-muted">
          <span className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-brand-orange" /> Open
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-dashed border-text-muted" /> Planned
          </span>
        </div>
      )}

      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative h-48 w-8 text-right font-mono text-[11px] text-text-muted">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={`${title}. Use the left and right arrow keys to read each day.`}
          onPointerMove={handleMove}
          onPointerDown={handleMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={handleKey}
          onBlur={() => setActive(null)}
          className="relative h-48"
        >
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-line/60" style={{ bottom: `${(tick / top) * 100}%` }} />
          ))}
          {isBars ? (
            <div className={cn('absolute inset-0 flex items-end', days.length <= 100 && 'gap-0.5')}>
              {days.map(({ date, completed }, index) => (
                <div key={date} className="flex h-full min-w-0 flex-1 items-end justify-center">
                  <div
                    className={cn('w-full max-w-6 rounded-t bg-brand-orange', active !== null && active !== index && 'opacity-50')}
                    style={{ height: `${(completed / top) * 100}%` }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <>
              <svg aria-hidden viewBox={`0 0 ${days.length} ${top}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
                <path d={toPath(days, ({ planned }) => planned, top)} className="stroke-text-muted" strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
                <path d={toPath(days, ({ open }) => open, top)} className="stroke-brand-orange" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {active !== null && (
                <div className="absolute inset-y-0 border-l border-text-muted" style={{ left: `${((active + 0.5) / days.length) * 100}%` }} />
              )}
            </>
          )}
          {day && active !== null && (
            <div
              role="status"
              className={cn(
                'pointer-events-none absolute top-0 z-10 whitespace-nowrap border border-line bg-bg-dark px-3 py-2 text-xs',
                active > days.length / 2 ? '-translate-x-full' : 'translate-x-2',
              )}
              style={{ left: `${((active + 0.5) / days.length) * 100}%` }}
            >
              <p className="text-text-muted">{formats.day(day.date)}</p>
              {isBars ? (
                <p>
                  <strong>{day.completed}</strong> completed
                </p>
              ) : (
                <>
                  {day.open !== null && (
                    <p>
                      <strong>{day.open}</strong> open
                    </p>
                  )}
                  <p>
                    <strong>{day.planned}</strong> planned
                  </p>
                </>
              )}
            </div>
          )}
        </div>
        <div className="col-start-2 mt-2 flex justify-between font-mono text-[11px] text-text-muted">
          {labels.map((index) => (
            <span key={index}>{formats.day(days[index].date)}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
