'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRightIcon, ListIcon, XIcon } from '@phosphor-icons/react/ssr';
import { Logo } from '@/components/logo';
import { Wordmark } from '@/components/wordmark';
import { CONTACT_EMAIL, GITHUB_URL, PAGE_LINKS, SOURCE_URL, STUDIO_URL } from '../links';
import { ThemeSwitch } from './theme-switch';

const CARDS = [
  { title: 'Product', links: PAGE_LINKS.slice(0, 5) },
  {
    title: 'Help',
    links: [
      ...PAGE_LINKS.slice(5),
      { href: '/privacy', label: 'Privacy', hint: 'What we save and why' },
      { href: '/terms', label: 'Terms', hint: 'The rules in plain words' },
      { href: '/refunds', label: 'Refunds', hint: 'Your money back within 14 days' },
      { href: SOURCE_URL, label: 'Source code', hint: 'Read it or run your own copy' },
    ],
  },
  {
    title: 'Studio',
    links: [
      { href: STUDIO_URL, label: 'Three Bugs Studio', hint: 'The team behind this' },
      { href: `${STUDIO_URL}/templates`, label: 'Website templates', hint: 'With live demos' },
      { href: `${GITHUB_URL}/3bcad`, label: '3BCAD', hint: 'Open-source 3D CAD' },
      { href: `${GITHUB_URL}/3binfrastructure`, label: '3B Infrastructure', hint: 'Open-source engineering notes' },
    ],
  },
];

const MENU_ID = 'site-menu';
// The browser closes a popover on Escape or a click outside. The installed React types do not know it yet.
const popover = { popover: 'auto' } as object;
const popoverButton = { popoverTarget: MENU_ID } as object;

const mono = 'font-mono text-xs uppercase tracking-widest';

export function LandingNav() {
  const [isOpen, setIsOpen] = useState(false);
  // A link to a part of this page does not load a new one, so the menu has to go by itself.
  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest('a')) event.currentTarget.hidePopover();
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg-dark/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <Link href="/" aria-label="Three Bugs Workspace, home" className="flex h-11 items-center gap-3">
          <Logo className="h-9 w-14 md:hidden" />
          <Wordmark className="hidden md:inline-flex" />
        </Link>
        <div className="flex items-center gap-2 md:gap-3">
          <Link href="/login" className={`${mono} flex h-10 items-center rounded-sm px-2 text-text-muted hover:text-text-light`}>
            Log in
          </Link>
          <ThemeSwitch />
          <button
            type="button"
            {...popoverButton}
            className={`${mono} cut-corner inline-flex h-10 items-center gap-2 border border-field bg-bg-card px-3 hover:border-text-light md:px-4`}
          >
            <span aria-hidden className="h-2 w-2 bg-brand-orange" />
            {isOpen ? 'Close' : 'Menu'}
            {isOpen ? (
              <XIcon aria-hidden className="h-4 w-4 text-brand-orange" />
            ) : (
              <ListIcon aria-hidden className="h-4 w-4 text-brand-orange" />
            )}
          </button>
          <Link
            href="/register"
            className={`${mono} hidden h-10 items-center gap-2 rounded-sm bg-brand-orange px-5 font-bold text-black hover:bg-orange-400 lg:inline-flex`}
          >
            Get started
            <ArrowUpRightIcon aria-hidden weight="bold" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <nav
        id={MENU_ID}
        aria-label="Main"
        {...popover}
        onToggle={(event) => setIsOpen((event.nativeEvent as ToggleEvent).newState === 'open')}
        onClick={handleMenuClick}
        className="dropdown fixed inset-x-0 bottom-auto top-16 m-0 max-h-[calc(100dvh-4rem)] w-full max-w-none overflow-y-auto overscroll-contain border-0 border-b border-line bg-bg-dark p-0 text-text-light shadow-2xl"
      >
        <div className="mx-auto grid max-w-6xl gap-3 px-5 py-5 sm:grid-cols-2 sm:px-8 md:gap-4 md:py-8 lg:grid-cols-4">
          {CARDS.map((card) => (
            <section key={card.title} className="border border-line bg-bg-card p-4 md:p-5">
              <h2 className="mb-2 text-lg font-bold tracking-tight">{card.title}</h2>
              <ul>
                {card.links.map(({ href, label, hint }) => (
                  <li key={href}>
                    <a href={href} className="group -mx-2 flex items-center justify-between gap-3 px-2 py-2 hover:bg-white/5">
                      <span>
                        <span className="block text-sm font-medium group-hover:text-brand-orange">{label}</span>
                        <span className="mt-0.5 block text-xs text-text-muted">{hint}</span>
                      </span>
                      {!href.startsWith('/') && (
                        <ArrowUpRightIcon aria-hidden className="h-3.5 w-3.5 shrink-0 text-brand-orange" />
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="flex flex-col bg-brand-orange p-4 text-[#090909] md:p-5">
            <p className="flex items-center gap-2 text-xs font-medium">
              <span aria-hidden className="h-2 w-2 bg-current" />
              Ready when you are
            </p>
            <h2 className="mb-5 mt-3 text-balance text-2xl font-bold leading-tight tracking-tight">
              Start with one project. See how it feels.
            </h2>
            <Link
              href="/register"
              className="mt-auto bg-[#090909] px-4 py-3 text-center text-sm font-semibold text-[#F5F5F3] hover:bg-[#262626] focus-visible:outline-[#090909]"
            >
              Create your workspace
            </Link>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-3 py-1.5 text-sm underline-offset-4 hover:underline focus-visible:outline-[#090909]"
            >
              {CONTACT_EMAIL}
            </a>
          </section>
        </div>
      </nav>
    </header>
  );
}
