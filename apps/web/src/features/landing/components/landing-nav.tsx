import React from 'react';
import Link from 'next/link';
import { buttonStyles } from '@threebugs/ui';
import { Logo } from '@/components/logo';

const LINKS = [
  { href: '/#studios', label: 'For studios' },
  { href: '/#clients', label: 'For clients' },
  { href: '/#how-it-works', label: 'How it works' },
];

export function LandingNav() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg-dark">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:px-8">
        <Link href="/" className="flex h-11 items-center gap-2 whitespace-nowrap font-bold">
          <Logo className="h-7 w-10 shrink-0" />
          <span>
            Three Bugs<span className="hidden sm:inline"> Workspace</span>
          </span>
        </Link>
        <nav aria-label="Main" className="ml-6 hidden gap-6 text-sm text-text-muted md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="rounded-md py-2.5 hover:text-text-light">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/login" className={buttonStyles('ghost', 'sm')}>
            Log in
          </Link>
          <Link href="/register" className={buttonStyles('primary', 'sm')}>
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
