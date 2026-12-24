import React from 'react';
import { TicketStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const isOpen = status === TicketStatus.OPEN;
  return (
    <span
      className={cn(
        'shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider',
        isOpen ? 'border-emerald-500/40 text-emerald-300' : 'border-line text-text-muted',
      )}
    >
      {isOpen ? 'Open' : 'Closed'}
    </span>
  );
}
