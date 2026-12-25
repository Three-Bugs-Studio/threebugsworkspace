'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { MoonIcon, SunIcon } from '@phosphor-icons/react/ssr';

/** Both looks are in the page and the theme class picks one, because the server does not know the theme. */
export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      aria-label="Switch between dark and light"
      onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}
      className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-sm border border-field bg-bg-card px-2.5 font-mono text-xs font-semibold tracking-wider hover:border-brand-orange"
    >
      <span className="contents in-[.light]:hidden">
        <SunIcon aria-hidden className="h-4 w-4 text-brand-orange" />
        <span className="hidden sm:inline">DARK</span>
      </span>
      <span className="hidden in-[.light]:contents">
        <MoonIcon aria-hidden className="h-4 w-4 text-brand-orange" />
        <span className="hidden sm:inline">LIGHT</span>
      </span>
    </button>
  );
}
