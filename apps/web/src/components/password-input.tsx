'use client';

import React, { useState } from 'react';
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react/ssr';
import { cn, inputStyles } from '@threebugs/ui';

/** A password that can be shown, to find a typing mistake. */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<'input'>, 'type'>) {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeSlashIcon : EyeIcon;
  return (
    <span className="relative block">
      <input {...props} type={isVisible ? 'text' : 'password'} className={cn(inputStyles, 'pr-12', className)} />
      <button
        type="button"
        aria-label={isVisible ? 'Hide password' : 'Show password'}
        onClick={() => setIsVisible(!isVisible)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-text-muted hover:text-text-light"
      >
        <Icon weight="duotone" aria-hidden className="h-4 w-4" />
      </button>
    </span>
  );
}
