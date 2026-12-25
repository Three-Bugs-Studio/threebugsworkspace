'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ApprovalStatus, DashboardTaskDto } from '@threebugs/types';
import { Badge, Button } from '@threebugs/ui';
import { useFormats } from '@/features/auth';

const SHORT = 5;

export function WaitingList({ tasks, total }: { tasks: DashboardTaskDto[]; total: number }) {
  const formats = useFormats();
  const [showAll, setShowAll] = useState(false);

  return (
    <section aria-labelledby="waiting" className="mb-10">
      <h2 id="waiting" className="mb-4 text-lg font-semibold">
        Waiting for you
        {total > 0 && <span className="ml-2 text-sm font-normal text-text-muted">{total}</span>}
      </h2>
      {tasks.length === 0 ? (
        <p className="rounded-lg border border-line bg-bg-card p-4 text-sm text-text-muted sm:px-6">
          Nothing right now. You are all caught up.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg-card">
          {(showAll ? tasks : tasks.slice(0, SHORT)).map((task) => (
            <li key={task.id}>
              <Link
                href={`/projects/${task.project.id}?task=${task.id}`}
                className="flex items-center gap-4 p-4 -outline-offset-2 hover:bg-white/5 sm:px-6"
              >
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
                      <span className="text-xs font-medium text-red-400">Late, was due {formats.day(task.dueDate)}</span>
                    )}
                    {task.approval === ApprovalStatus.REQUESTED && <Badge tone="amber">Needs approval</Badge>}
                    {task.approval === ApprovalStatus.CHANGES_REQUESTED && <Badge tone="purple">Changes wanted</Badge>}
                  </span>
                </span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {tasks.length > SHORT && (
        <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show ${tasks.length < total ? `the first ${tasks.length}` : `all ${total}`}`}
        </Button>
      )}
    </section>
  );
}
