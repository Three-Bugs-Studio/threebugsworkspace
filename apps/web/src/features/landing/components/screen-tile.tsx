import React from 'react';
import { cn } from '@threebugs/ui';

interface ScreenTileProps {
  title: string;
  text: string;
  className?: string;
  /** A picture of the app. It may run out of the tile at the bottom. */
  children: React.ReactNode;
}

export function ScreenTile({ title, text, className, children }: ScreenTileProps) {
  return (
    <li className={cn('scroll-in flex flex-col overflow-hidden rounded-2xl border border-line bg-bg-card p-2', className)}>
      <div className="p-4 sm:p-5">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-text-muted">{text}</p>
      </div>
      <div className="swiss-grid relative min-h-64 flex-1 overflow-hidden rounded-xl border border-line bg-bg-dark sm:min-h-72">
        {children}
      </div>
    </li>
  );
}
