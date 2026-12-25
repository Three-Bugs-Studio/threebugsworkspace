import * as React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const variants = {
  primary: 'bg-brand-orange text-black hover:bg-orange-400',
  secondary: 'border border-field bg-bg-card text-text-light hover:border-text-muted hover:bg-white/5',
  danger: 'border border-red-500/40 text-red-400 hover:bg-red-500/10',
  ghost: 'text-text-muted hover:text-text-light hover:bg-white/5',
};

/** Bigger on phones, where a finger needs about 44 pixels. */
const sizes = {
  sm: 'h-10 px-3 text-sm sm:h-9',
  md: 'h-11 px-4 text-sm sm:h-10',
  lg: 'h-12 px-6 text-base',
};

/** The button look, also for links that act like a button. */
export function buttonStyles(variant: keyof typeof variants = 'primary', size: keyof typeof sizes = 'md') {
  return cn(
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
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
