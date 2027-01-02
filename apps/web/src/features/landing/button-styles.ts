import { cn } from '@threebugs/ui';

/** The raised button of the main site. Only the public pages use it; the app keeps its calmer buttons. */
export const raisedButton = (variant: 'primary' | 'secondary' = 'primary') =>
  cn(
    'btn-raised inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap px-6 font-mono text-xs font-semibold uppercase tracking-widest',
    variant === 'primary' ? 'bg-brand-orange text-[#090909]' : 'bg-bg-card text-text-light',
  );
