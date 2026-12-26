import React from 'react';

/** Grey shapes where the cards will be. */
export const DashboardSkeleton = () => (
  <div role="status" aria-label="Loading" className="grid grid-flow-dense gap-4 md:grid-cols-2 xl:grid-cols-3">
    <div className="sweep h-96 rounded-2xl bg-bg-card" />
    <div className="sweep h-96 rounded-2xl bg-bg-card md:col-span-2" />
    <div className="sweep h-72 rounded-2xl bg-bg-card" />
    <div className="sweep h-72 rounded-2xl bg-bg-card" />
    <div className="sweep h-72 rounded-2xl bg-bg-card" />
  </div>
);
