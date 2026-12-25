import React from 'react';
import { Michroma } from 'next/font/google';
import { cn } from '@threebugs/ui';
import { Logo } from './logo';

const michroma = Michroma({ weight: '400', subsets: ['latin'], display: 'swap' });

/** The logo with the name on a plate, as on the main site. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Logo className="h-10 w-15 shrink-0" />
      <span className="name-plate relative isolate flex h-8 items-center whitespace-nowrap pl-3 pr-10">
        <span className={cn(michroma.className, 'text-xs tracking-[0.2em]')}>THREE BUGS</span>
      </span>
    </span>
  );
}
