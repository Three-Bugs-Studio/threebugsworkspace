import React from 'react';
import { cn } from '@threebugs/ui';

/** Decoration: the name is always next to it. */
export function Avatar({ name, url, className }: { name: string; url?: string | null; className?: string }) {
  const styles = cn('h-8 w-8 shrink-0 rounded-sm border border-line object-cover', className);
  if (url) return <img src={url} alt="" referrerPolicy="no-referrer" className={styles} />;
  return (
    <span aria-hidden className={cn(styles, 'flex items-center justify-center font-mono text-xs uppercase')}>
      {[...name.trim()][0]}
    </span>
  );
}
