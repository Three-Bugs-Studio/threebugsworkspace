import * as React from 'react';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-12 text-sm text-text-muted">
      <span aria-hidden className="h-4 w-4 rounded-full border-2 border-line border-t-brand-orange motion-safe:animate-spin" />
      {label}
    </p>
  );
}

interface EmptyStateProps {
  title: string;
  /** What to do next. */
  text?: string;
  children?: React.ReactNode;
}

export function EmptyState({ title, text, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-text-muted">{text}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}
