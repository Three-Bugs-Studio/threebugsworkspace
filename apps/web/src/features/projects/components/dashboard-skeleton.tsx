import React from 'react';

/** Grey shapes where the tasks and the projects will be. */
export const DashboardSkeleton = () => (
  <div role="status" aria-label="Loading" className="grid gap-10 xl:grid-cols-[3fr_2fr] xl:gap-8">
    <div className="sweep h-72 rounded-lg bg-bg-card" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
      <div className="sweep h-36 rounded-lg bg-bg-card" />
      <div className="sweep h-36 rounded-lg bg-bg-card" />
    </div>
  </div>
);
