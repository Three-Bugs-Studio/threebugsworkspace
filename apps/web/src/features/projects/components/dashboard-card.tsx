import React from 'react';
import { cn } from '@threebugs/ui';

interface DashboardCardProps {
  id: string;
  title: React.ReactNode;
  /** On the right of the title. */
  action?: React.ReactNode;
  /** The place on the page. The cards come in one after the other. */
  index: number;
  className?: string;
  children: React.ReactNode;
}

export function DashboardCard({ id, title, action, index, className, children }: DashboardCardProps) {
  return (
    <section
      aria-labelledby={id}
      style={{ '--i': index } as React.CSSProperties}
      className={cn('panel rise relative flex min-w-0 flex-col rounded-2xl border border-line p-4 sm:p-5', className)}
    >
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={id} className="flex items-center gap-2.5 text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
