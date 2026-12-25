'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr';
import { DashboardDto } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { DashboardCard } from './dashboard-card';

const DAY = 24 * 60 * 60 * 1000;
const toText = (time: number) => new Date(time).toISOString().slice(0, 10);
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Shows on which days open tasks are due. All days are in UTC, because a due date is a day and not a moment. */
export function DueCalendar({ today, due }: { today: string; due: DashboardDto['due'] }) {
  const formats = useFormats();
  const dayOf = ({ dueDate }: DashboardDto['due'][number]) => toText(new Date(dueDate).getTime());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(() => due.map(dayOf).find((day) => day >= today) ?? today);

  const [year, number] = month.split('-').map(Number);
  const first = Date.UTC(year, number - 1);
  const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY;
  const weeks = Math.ceil((Date.UTC(year, number) - start) / DAY / 7);
  const step = (months: number) => setMonth(toText(Date.UTC(year, number - 1 + months)).slice(0, 7));
  const tasks = due.filter((task) => dayOf(task) === selected);
  const arrow = 'grid h-10 w-10 place-items-center rounded-full border border-line hover:border-field sm:h-9 sm:w-9';

  return (
    <DashboardCard
      id="calendar"
      index={1}
      title={
        <>
          <span className="sr-only">Due dates, </span>
          <span aria-live="polite">{monthName.format(first)}</span>
        </>
      }
      action={
        <div className="flex gap-1.5">
          <button type="button" aria-label="Previous month" onClick={() => step(-1)} className={arrow}>
            <CaretLeftIcon aria-hidden weight="bold" className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Next month" onClick={() => step(1)} className={arrow}>
            <CaretRightIcon aria-hidden weight="bold" className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <div aria-hidden className="grid grid-cols-7 pb-2 text-center text-xs text-text-muted">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, index) => (
          <span key={index}>{name}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
        {Array.from({ length: weeks * 7 }, (_, index) => {
          const day = toText(start + index * DAY);
          const count = due.filter((task) => dayOf(task) === day).length;
          const isToday = day === today;
          const cell = cn('relative grid h-9 w-full place-items-center rounded-lg', isToday ? 'bg-brand-orange font-semibold text-black' : 'bg-white/5');
          if (!day.startsWith(month)) return <li key={day} aria-hidden className="hatch h-9 rounded-lg opacity-60" />;
          return (
            <li key={day} aria-current={isToday ? 'date' : undefined}>
              {count === 0 ? (
                <span className={cn(cell, !isToday && 'text-text-muted')}>{Number(day.slice(8))}</span>
              ) : (
                <button
                  type="button"
                  aria-pressed={day === selected}
                  aria-label={`${formats.day(day)}, ${count} due${day < today ? ', late' : ''}`}
                  onClick={() => setSelected(day)}
                  className={cn(cell, 'font-semibold ring-inset hover:ring-1 hover:ring-field', day === selected && 'ring-2 ring-text-light hover:ring-2 hover:ring-text-light')}
                >
                  {Number(day.slice(8))}
                  <span
                    aria-hidden
                    className={cn('absolute bottom-1 h-1 w-1 rounded-full', isToday ? 'bg-black' : day < today ? 'bg-red-400' : 'bg-brand-orange')}
                  />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex-1 rounded-xl border border-line bg-white/5 p-3">
        <p className={cn('text-xs text-text-muted', tasks.length > 0 && selected < today && 'font-medium text-red-400')}>
          {selected === today ? 'Today' : formats.day(selected)}
          {tasks.length > 0 && `, ${tasks.length} ${selected < today ? 'late' : 'due'}`}
        </p>
        {tasks.length === 0 ? (
          <p className="mt-1 text-sm">Nothing due.</p>
        ) : (
          <ul className="mt-1 max-h-28 overflow-y-auto">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link
                  href={`/projects/${task.project.id}?task=${task.id}`}
                  className="block rounded-md py-1.5 text-sm font-medium -outline-offset-2 hover:text-brand-orange"
                >
                  <span className="block truncate">{task.title}</span>
                  <span className="block truncate text-xs font-normal text-text-muted">{task.project.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardCard>
  );
}
