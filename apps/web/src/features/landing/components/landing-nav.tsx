'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLanguage } from '../context/language-context';
import { LanguageToggle } from './language-toggle';

export const LandingNav: React.FC = () => {
  const { t } = useLanguage();
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    if (isLight) {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  }, [isLight]);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-800/80 bg-[#090909]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
        <Link href="/" className="flex items-center gap-3 group">
          <Image
            src="/apple-touch-icon.png"
            alt="Three Bugs Workspace Logo"
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg border border-white/15 shadow-md group-hover:scale-105 transition-transform"
          />
          <span className="text-base font-bold tracking-tight text-[#F5F5F3]">
            Three Bugs <span className="text-[#FF6A00]">Workspace</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-xs font-mono font-semibold uppercase tracking-wider text-[#C0C0C5]">
          <a href="#features" className="transition hover:text-[#FF6A00]">
            {t('nav.capabilities')}
          </a>
          <a href="#architecture" className="transition hover:text-[#FF6A00]">
            {t('nav.architecture')}
          </a>
          <a href="#pricing" className="transition hover:text-[#FF6A00]">
            {t('nav.pricing')}
          </a>
          <a href="#faq" className="transition hover:text-[#FF6A00]">
            {t('nav.faq')}
          </a>
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* Animated Language Toggle */}
          <LanguageToggle />

          {/* Theme Switch */}
          <div className="theme-toggle-wrapper" title="Toggle Light/Dark Theme">
            <label className="theme-switch-label">
              <input
                type="checkbox"
                className="theme-checkbox"
                checked={isLight}
                onChange={(e) => setIsLight(e.target.checked)}
              />
              <span className="theme-slider"></span>
            </label>
          </div>

          <Link
            href="/login"
            className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#C0C0C5] transition hover:bg-white/10 hover:text-white"
          >
            {t('nav.login')}
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-[#FF6A00] px-4 py-2 text-xs font-bold text-white border border-[#FF6A00] shadow-md shadow-[#FF6A00]/20 transition hover:bg-orange-600"
          >
            {t('nav.launch')}
          </Link>
        </div>
      </div>
    </header>
  );
};
