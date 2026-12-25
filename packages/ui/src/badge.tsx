import * as React from 'react';
import { cn } from './button';

const tones = {
  neutral: 'border-line text-text-muted',
  blue: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
  green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  purple: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
};

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return (
    <span className={cn('shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone])}>
      {children}
    </span>
  );
}
