'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { Button, cn } from '@threebugs/ui';
import { dayIn } from '@threebugs/utils';
import { useFormats, useMe } from '@/features/auth';
import { COLUMNS } from '../columns';

const DAY = 24 * 60 * 60 * 1000;
const ROW = 40;
/** Width of one day in pixels. */
const SCALES = { Day: 40, Week: 14, Month: 5 };

/** Days are whole numbers here, counted from 1970. */
const toDay = (date: Date | string) => Math.floor(new Date(date).getTime() / DAY);
const toDate = (day: number) => new Date(day * DAY);
const toText = (day: number) => toDate(day).toISOString().slice(0, 10);

type Edge = 'move' | 'start' | 'end';
interface Dates {
  startDate?: string;
  dueDate?: string;
}
interface Drag {
  id: string;
  edge: Edge;
  fromX: number;
  days: number;
}

interface TimelineProps {
  tasks: TaskDto[];
  canEdit: boolean;
  onOpen: (task: TaskDto) => void;
  /** Resolves when the new dates are loaded, or the change failed. */
  onChange: (id: string, dates: Dates) => Promise<unknown>;
}

export function Timeline({ tasks, canEdit, onOpen, onChange }: TimelineProps) {
  const formats = useFormats();
  const { data: me } = useMe();
  const [scale, setScale] = useState<keyof typeof SCALES>('Week');
  const [drag, setDrag] = useState<Drag | null>(null);
  const wasDragged = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const width = SCALES[scale];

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

  /** Where a bar is right now, also while it is dragged. */
  const place = (row: (typeof rows)[number]) => {
    const days = drag?.id === row.task.id ? drag.days : 0;
    if (!drag || days === 0) return row;
    return {
      ...row,
      start: drag.edge === 'end' ? row.start : drag.edge === 'move' ? row.start + days : Math.min(row.start + days, row.end),
      end: drag.edge === 'start' ? row.end : drag.edge === 'move' ? row.end + days : Math.max(row.end + days, row.start),
    };
  };

  const handleDown = (event: React.PointerEvent, id: string) => {
    wasDragged.current = false;
    if (!canEdit || drag || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const edge = ((event.target as HTMLElement).dataset.edge ?? 'move') as Edge;
    setDrag({ id, edge, fromX: event.clientX, days: 0 });
  };
  const handleMove = (event: React.PointerEvent, id: string) => {
    if (drag?.id !== id || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const days = Math.round((event.clientX - drag.fromX) / width);
    if (days !== 0) wasDragged.current = true;
    if (days !== drag.days) setDrag({ ...drag, days });
  };
  const handleUp = async (row: (typeof rows)[number]) => {
    if (drag?.id !== row.task.id) return;
    const { start, end } = place(row);
    if (start !== row.start || end !== row.end) {
      const { startDate, dueDate } = row.task;
      await onChange(row.task.id, {
        // Moving a task with one date must not give it a second one.
        startDate: drag.edge !== 'move' || startDate ? toText(start) : undefined,
        dueDate: drag.edge !== 'move' || dueDate ? toText(end) : undefined,
      }).catch(() => undefined);
    }
    setDrag(null);
  };

  const placed = rows.map(place);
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
        <div role="group" aria-label="Scale" className="flex gap-1">
          {(Object.keys(SCALES) as (keyof typeof SCALES)[]).map((name) => (
            <Button
              key={name}
              type="button"
              size="sm"
              variant={name === scale ? 'secondary' : 'ghost'}
              aria-pressed={name === scale}
              onClick={() => setScale(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        {COLUMNS.map(({ id, label, color }) => (
          <span key={id} className="flex items-center gap-1.5">
            <span className={cn('h-2 w-4 rounded-sm', color)} />
            {label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-red-400" />
          Still blocked
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-text-muted">No task has a date yet. Open a task and choose a start or due date.</p>
      ) : (
        <div ref={scroller} className="overflow-x-auto border border-line bg-bg-card">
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
                  className="absolute inset-y-0 border-l border-line/50 pl-1 pt-2 font-mono text-[10px] text-text-muted"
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
                {rows.map((row, index) => {
                  const { task, start, end } = placed[index];
                  const waiting = task.dependencies?.filter(({ dependsOnTask }) => dependsOnTask?.status !== TaskStatus.DONE);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      title={`${task.title}: ${formats.day(toDate(start))} – ${formats.day(toDate(end))}`}
                      aria-label={`${task.title}, ${formats.day(toDate(start))} to ${formats.day(toDate(end))}${
                        waiting?.length ? `, waits for ${waiting.map(({ dependsOnTask }) => dependsOnTask?.title).join(', ')}` : ''
                      }`}
                      onPointerDown={(event) => handleDown(event, task.id)}
                      onPointerMove={(event) => handleMove(event, task.id)}
                      onPointerUp={() => handleUp(row)}
                      onPointerCancel={() => setDrag(null)}
                      onClick={() => !wasDragged.current && onOpen(task)}
                      className={cn(
                        'absolute h-5 rounded-sm',
                        COLUMNS.find(({ id }) => id === task.status)?.color,
                        canEdit && 'cursor-grab touch-none active:cursor-grabbing',
                      )}
                      style={{ left: (start - first) * width + 1, width: (end - start + 1) * width - 2, top: index * ROW + 10 }}
                    >
                      {canEdit && width * (end - start + 1) >= 24 && (
                        <>
                          <span data-edge="start" className="absolute inset-y-0 left-0 w-2 cursor-ew-resize" />
                          <span data-edge="end" className="absolute inset-y-0 right-0 w-2 cursor-ew-resize" />
                        </>
                      )}
                    </button>
                  );
                })}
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
