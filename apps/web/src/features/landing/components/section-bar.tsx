import React from 'react';

/** The numbered line that opens each section, as on the main site. */
export function SectionBar({ number, label }: { number: string; label: string }) {
  return (
    <div className="border-y border-line">
      <p className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-4 font-mono text-xs uppercase tracking-widest sm:px-8">
        <span className="text-brand-orange">{number}</span>
        <span aria-hidden className="h-px w-8 bg-zinc-600" />
        {label}
      </p>
    </div>
  );
}
