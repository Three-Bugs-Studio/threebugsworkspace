import React from 'react';
import { ProjectStatus, TaskPriority, TaskStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';
// Not from the feature index, which would also load the drag and drop code on this page.
import { COLUMNS } from '@/features/kanban/columns';
import { TaskCard } from '@/features/kanban/components/task-card';
import { StatusBadge } from '@/features/projects/components/status-badge';

const TASKS = [
  { title: 'Write the About page', status: TaskStatus.TODO, priority: TaskPriority.LOW },
  { title: 'Test on phones', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM },
  { title: 'Build the booking form', status: TaskStatus.IN_PROGRESS, priority: TaskPriority.URGENT },
  { title: 'Menu and photos', status: TaskStatus.IN_REVIEW, priority: TaskPriority.HIGH },
  { title: 'Homepage design', status: TaskStatus.DONE, priority: TaskPriority.HIGH },
  { title: 'Logo and colors', status: TaskStatus.DONE, priority: TaskPriority.MEDIUM },
];

/** A picture of a project page, made with the real task cards. */
export function SampleProject() {
  return (
    <div
      role="img"
      aria-label="Example project board with tasks in four columns: to do, in progress, in review and done"
      className="corner-brackets pointer-events-none relative mt-14 border border-line bg-bg-card p-4 sm:p-6 md:mt-20"
    >
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-xl font-bold">Riverside Café website</p>
        <StatusBadge status={ProjectStatus.ACTIVE} />
        <p className="flex items-center gap-2 font-mono text-xs text-text-muted sm:ml-auto">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Live: your studio, your client
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {COLUMNS.map((column) => {
          const tasks = TASKS.filter((task) => task.status === column.id);
          return (
            <div key={column.id} className="space-y-3 rounded-sm border border-line bg-bg-dark p-3">
              <p className="flex items-center gap-2 border-b border-line pb-2 text-sm font-semibold">
                <span className={cn('h-2 w-2 rounded-full', column.color)} />
                {column.label}
                <span className="font-mono text-xs font-normal text-text-muted">{tasks.length}</span>
              </p>
              {tasks.map((task) => (
                <TaskCard key={task.title} task={task} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
