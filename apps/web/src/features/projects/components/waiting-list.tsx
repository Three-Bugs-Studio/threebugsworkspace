'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CaretRightIcon,
  ClockCountdownIcon,
  NotePencilIcon,
  SealCheckIcon,
} from '@phosphor-icons/react/ssr';
import { ApprovalStatus, DashboardTaskDto } from '@threebugs/types';
import { Badge, Button, cn } from '@threebugs/ui';
import { useFormats } from '@/features/auth';

const SHORT = 5;

/** What the task needs, as a picture. The words are on the right. */
function getMark({ approval }: DashboardTaskDto) {
  if (approval === ApprovalStatus.REQUESTED)
    return { Icon: SealCheckIcon, color: 'bg-amber-500/10 text-amber-300' };
  if (approval === ApprovalStatus.CHANGES_REQUESTED)
    return { Icon: NotePencilIcon, color: 'bg-purple-500/10 text-purple-300' };
  return { Icon: ClockCountdownIcon, color: 'bg-red-500/10 text-red-400' };
}

export function WaitingList({ tasks, total }: { tasks: DashboardTaskDto[]; total: number }) {
  const formats = useFormats();
  const [showAll, setShowAll] = useState(false);

  return (
    <section aria-labelledby="waiting" className="min-w-0">
      <h2 id="waiting" className="mb-4 flex h-7 items-center gap-2.5 text-lg font-semibold">
        Waiting for you
        {total > 0 && (
          <span className="pop min-w-6 rounded-full bg-brand-orange px-1.5 py-0.5 text-center text-xs font-semibold text-black">
            {total}
          </span>
        )}
      </h2>
      {tasks.length === 0 ? (
        <div className="rise flex items-center gap-4 rounded-lg border border-line bg-bg-card p-4 text-sm text-text-muted sm:px-6">
          <span aria-hidden className="pop rounded-full bg-emerald-500/10 p-2 text-emerald-300">
            {/* Drawn as a line, because the icons are shapes and cannot draw themselves. */}
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="draw-check h-5 w-5"
            >
              <path d="M4 10.5l4 4 8-9" />
            </svg>
          </span>
          <p>Nothing right now. You are all caught up.</p>
        </div>
      ) : (
        <div className="beam rise relative rounded-lg">
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg-card">
            {(showAll ? tasks : tasks.slice(0, SHORT)).map((task, index) => {
              const { Icon, color } = getMark(task);
              return (
                <li
                  key={task.id}
                  className="rise"
                  style={{ '--i': index % SHORT } as React.CSSProperties}
                >
                  <Link
                    href={`/projects/${task.project.id}?task=${task.id}`}
                    className="group flex items-center gap-4 p-4 -outline-offset-2 hover:bg-white/5 sm:px-6"
                  >
                    <span aria-hidden className={cn('shrink-0 rounded-md p-2', color)}>
                      <Icon
                        weight="duotone"
                        className="h-5 w-5 transition-transform group-hover:scale-110 motion-reduce:transition-none"
                      />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-2 sm:flex-row sm:items-center">
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-medium">{task.title}</span>
                        <span className="mt-0.5 block break-words text-xs text-text-muted">
                          {task.project.name}
                          {task.assignee && ` · ${task.assignee.name}`}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        {task.isLate && task.dueDate && (
                          <span className="text-xs font-medium text-red-400">
                            Late, was due {formats.day(task.dueDate)}
                          </span>
                        )}
                        {task.approval === ApprovalStatus.REQUESTED && (
                          <Badge tone="amber">Needs approval</Badge>
                        )}
                        {task.approval === ApprovalStatus.CHANGES_REQUESTED && (
                          <Badge tone="purple">Changes wanted</Badge>
                        )}
                      </span>
                    </span>
                    <CaretRightIcon
                      weight="bold"
                      aria-hidden
                      className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {tasks.length > SHORT && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll
            ? 'Show fewer'
            : `Show ${tasks.length < total ? `the first ${tasks.length}` : `all ${total}`}`}
        </Button>
      )}
    </section>
  );
}
