import * as React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const variants = {
  primary: 'bg-brand-orange text-black hover:bg-orange-400',
  secondary: 'border border-line text-text-light hover:border-brand-orange',
  danger: 'border border-red-500/40 text-red-400 hover:bg-red-500/10',
  ghost: 'text-text-muted hover:text-text-light hover:bg-white/5',
};

const sizes = {
  sm: 'h-8 px-3 text-[11px]',
  md: 'h-10 px-4 text-xs',
  lg: 'h-12 px-6 text-sm',
};

/** The button look, also for links that act like a button. */
export function buttonStyles(variant: keyof typeof variants = 'primary', size: keyof typeof sizes = 'md') {
  return cn(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap font-mono font-semibold uppercase tracking-wider transition-colors rounded-sm disabled:opacity-50 disabled:pointer-events-none',
    variants[variant],
    sizes[size],
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonStyles(variant, size), className)} {...props} />
  ),
);

Button.displayName = 'Button';
