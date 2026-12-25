import * as React from 'react';
import { shake } from './motion';

/** Text of 16 pixels on phones, because iPhones zoom into anything smaller. */
export const inputStyles =
  'min-h-11 w-full rounded-md border border-field bg-bg-dark px-3 py-2 text-base text-text-light placeholder:text-zinc-500 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange disabled:opacity-70 sm:min-h-10 sm:text-sm';

export const checkboxStyles = 'check h-5 w-5 shrink-0 cursor-pointer';

/** For a checkbox with role="switch": a setting that is on or off. */
export const switchStyles = 'switch h-6 w-10 shrink-0 cursor-pointer';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  /** The input. The label wraps it, so it needs no id. */
  children: React.ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  return (
    <label className="block min-w-0" onInvalidCapture={(event) => shake(event.currentTarget)}>
      <span className="mb-2 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-xs text-text-muted">{hint}</span>}
      {error && (
        <span ref={shake} role="alert" className="mt-2 block text-sm text-red-400">
          {error}
        </span>
      )}
    </label>
  );
}
