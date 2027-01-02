import React from 'react';

/** The small line above a heading. */
export const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="flex items-center gap-3 whitespace-nowrap font-mono text-xs uppercase tracking-widest sm:tracking-[0.25em] text-brand-orange">
    {children}
    <span aria-hidden className="h-px w-12 bg-line" />
  </p>
);
