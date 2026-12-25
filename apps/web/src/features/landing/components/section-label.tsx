import React from 'react';

export const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="flex w-fit items-center gap-2 rounded-full border border-line bg-bg-card px-3.5 py-1.5 font-mono text-xs uppercase tracking-widest text-text-muted">
    <span aria-hidden className="h-1.5 w-1.5 bg-brand-orange" />
    {children}
  </p>
);
