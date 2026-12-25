import React from 'react';
import { LabelDto } from '@threebugs/types';

/** The color is only a dot, so the name stays readable with every color. */
export function LabelChip({ label }: { label: LabelDto }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-sm border border-line px-1.5 py-0.5 text-[11px]">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
      <span className="truncate">{label.name}</span>
    </span>
  );
}
