import React from 'react';
import { Michroma } from 'next/font/google';
import { cn } from '@threebugs/ui';
import { Logo } from './logo';

const michroma = Michroma({ weight: '400', subsets: ['latin'], display: 'swap' });

interface WordmarkProps {
  className?: string;
  /** For the name alone, to hide it where only the cube fits. */
  nameClassName?: string;
}

/** The logo with the name next to it, as on the main site. */
export function Wordmark({ className, nameClassName }: WordmarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <Logo className="h-10 w-auto shrink-0" />
      <span className={cn(michroma.className, 'whitespace-nowrap text-sm tracking-widest', nameClassName)}>THREE BUGS</span>
    </span>
  );
}
