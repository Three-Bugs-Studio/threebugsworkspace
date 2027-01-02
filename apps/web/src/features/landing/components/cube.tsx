import React from 'react';
import { cn } from '@threebugs/ui';

interface CubeProps {
  className?: string;
  /** Orange on both sides instead of one. */
  isOrange?: boolean;
}

/** A cube like the one in the logo, as decoration. */
export function Cube({ className, isOrange }: CubeProps) {
  return (
    <svg aria-hidden viewBox="0 0 100 112" strokeWidth="3" strokeLinejoin="round" className={cn('stroke-bg-dark', className)}>
      <path d="M50 4 L96 30 L50 56 L4 30 Z" className="fill-text-light" />
      <path d="M4 30 L50 56 L50 108 L4 82 Z" className="fill-brand-orange" />
      <path d="M96 30 L96 82 L50 108 L50 56 Z" className={isOrange ? 'fill-brand-orange' : 'fill-text-light'} />
    </svg>
  );
}
