import * as React from 'react';

export const inputStyles =
  'w-full rounded-sm border border-line bg-bg-dark px-3 py-2 text-sm text-text-light placeholder:text-zinc-500 focus:border-brand-orange focus:outline-none disabled:opacity-70';

interface FieldProps {
  label: string;
  error?: string;
  /** The input. The label wraps it, so it needs no id. */
  children: React.ReactNode;
}

export function Field({ label, error, children }: FieldProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-xs uppercase tracking-wider text-text-muted">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-400">{error}</span>}
    </label>
  );
}
