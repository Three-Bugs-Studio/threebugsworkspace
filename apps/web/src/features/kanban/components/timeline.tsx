'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { Button, cn, EmptyState, Segmented } from '@threebugs/ui';
import { dayIn } from '@threebugs/utils';
import { useFormats, useMe } from '@/features/auth';
import { COLUMNS } from '../columns';
import { useBarDrag } from '../hooks/use-bar-drag';
import { TaskDates, toDate, toDay } from '../timeline-days';
import { TimelineBar } from './timeline-bar';

const ROW = 44;
/** Width of one day in pixels. */
const SCALES = { Day: 40, Week: 14, Month: 5 };

interface TimelineProps {
  tasks: TaskDto[];
  canEdit: boolean;
  onOpen: (task: TaskDto) => void;
  /** Resolves when the new dates are loaded, or the change failed. */
  onChange: (id: string, dates: TaskDates) => Promise<unknown>;
}

/** All tasks with a date as bars on a calendar, with lines between those that wait for each other. */
export function Timeline({ tasks, canEdit, onOpen, onChange }: TimelineProps) {
  const formats = useFormats();
  const { data: me } = useMe();
  const [scale, setScale] = useState<keyof typeof SCALES>('Week');
  const scroller = useRef<HTMLDivElement>(null);
  const width = SCALES[scale];
  const drag = useBarDrag({ width, canEdit, onChange });

  const rows = useMemo(
    () =>
      tasks
        .flatMap((task) => {
          // With only one date, the task takes that day.
          const start = task.startDate ?? task.dueDate;
          const end = task.dueDate ?? task.startDate;
          return start && end ? [{ task, start: toDay(start), end: toDay(end) }] : [];
        })
        .sort((a, b) => a.start - b.start || a.end - b.end),
    [tasks],
  );
  const undated = tasks.filter(({ startDate, dueDate }) => !startDate && !dueDate);
  const today = toDay(dayIn(new Date(), me?.organization?.timezone ?? undefined));
  const first = Math.min(today, ...rows.map(({ start }) => start)) - 7;
  const last = Math.max(today, ...rows.map(({ end }) => end)) + 21;

  const ticks = useMemo(() => {
    const days = Array.from({ length: last - first + 1 }, (_, index) => first + index);
    if (scale === 'Day') return days;
    return days.filter((day) => (scale === 'Week' ? toDate(day).getUTCDay() === 1 : toDate(day).getUTCDate() === 1));
  }, [first, last, scale]);

  // Starts close to today. Later changes of the range must not move what someone looks at.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = (today - first - 5) * width;
  }, [width]);

  const placed = rows.map(drag.place);
  const lines = placed.flatMap(({ task, start }, index) =>
    (task.dependencies ?? []).flatMap(({ dependsOnTaskId, dependsOnTask }) => {
      const from = placed.findIndex((row) => row.task.id === dependsOnTaskId);
      if (from < 0) return [];
      const isBlocking = dependsOnTask?.status !== TaskStatus.DONE && task.status !== TaskStatus.DONE;
      const [x1, y1] = [(placed[from].end + 1 - first) * width, from * ROW + ROW / 2];
      const [x2, y2] = [(start - first) * width, index * ROW + ROW / 2];
      // Turns between two rows, because a line through a bar looks like a link to it.
      const between = y1 + (Math.sign(y2 - y1) * ROW) / 2;
      return [{ key: `${dependsOnTaskId}-${task.id}`, isBlocking, d: `M${x1} ${y1}h6V${between}H${x2 - 8}V${y2}h6` }];
    }),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-muted">
        <Segmented label="Scale" options={Object.keys(SCALES) as (keyof typeof SCALES)[]} value={scale} onChange={setScale} />
        {COLUMNS.map(({ id, label, color }) => (
          <span key={id} className="flex items-center gap-1.5">
            <span className={cn('h-2 w-4 rounded-md', color)} />
            {label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-red-400" />
          Still blocked
        </span>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No task has a date yet" text="Open a task and choose a start or due date. It then appears here." />
      ) : (
        <div ref={scroller} className="overflow-x-auto rounded-lg border border-line bg-bg-card">
          <div className="flex w-max">
            <ul aria-label="Tasks with dates" className="sticky left-0 z-20 w-32 shrink-0 border-r border-line bg-bg-card pt-8 sm:w-56">
              {rows.map(({ task }) => (
                <li key={task.id} style={{ height: ROW }}>
                  <button
                    type="button"
                    onClick={() => onOpen(task)}
                    className="h-full w-full truncate px-3 text-left text-sm hover:text-brand-orange"
                  >
                    {task.title}
                  </button>
                </li>
              ))}
            </ul>
            <div className="relative" style={{ width: (last - first + 1) * width, height: rows.length * ROW + 32 }}>
              {ticks.map((day) => (
                <div
                  key={day}
                  className="absolute inset-y-0 border-l border-line/50 pl-1 pt-2 font-mono text-xs text-text-muted"
                  style={{ left: (day - first) * width }}
                >
                  <span className="whitespace-nowrap">
                    {scale === 'Day' && toDate(day).getUTCDate() !== 1 ? toDate(day).getUTCDate() : formats.day(toDate(day))}
                  </span>
                </div>
              ))}
              <div
                title="Today"
                className="absolute inset-y-0 border-l-2 border-brand-orange"
                style={{ left: (today - first + 0.5) * width }}
              />
              <div className="absolute inset-x-0 top-8">
                <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ height: rows.length * ROW }}>
                  {lines.map(({ key, isBlocking, d }) => (
                    <g key={key} className={isBlocking ? 'text-red-400' : 'text-zinc-500'}>
                      <path d={d} fill="none" stroke="currentColor" strokeWidth={isBlocking ? 2 : 1} />
                    </g>
                  ))}
                </svg>
                {rows.map((row, index) => (
                  <TimelineBar
                    key={row.task.id}
                    row={row}
                    first={first}
                    width={width}
                    top={index * ROW + 10}
                    canEdit={canEdit}
                    drag={drag}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {undated.length > 0 && (
        <section aria-label="Tasks without dates" className="space-y-2">
          <h3 className="text-sm font-semibold">Without dates</h3>
          <ul className="flex flex-wrap gap-2">
            {undated.map((task) => (
              <li key={task.id} className="max-w-full">
                <Button type="button" variant="secondary" size="sm" className="max-w-full" onClick={() => onOpen(task)}>
                  <span className="truncate">{task.title}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
