'use client';

import React from 'react';
import Link from 'next/link';
import { DotPattern, GridPattern } from './dot-pattern';
import { useLanguage } from '../context/language-context';

export const LandingHero: React.FC = () => {
  const { t } = useLanguage();

  return (
    <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden bg-[#090909] py-20 px-6">
      {/* High Performance SVG Dot & Grid Pattern Background */}
      <GridPattern className="opacity-80" />
      <DotPattern
        width={32}
        height={32}
        cx={1.5}
        cy={1.5}
        cr={1.5}
        className="[mask-image:radial-gradient(600px_circle_at_center,white,transparent)] opacity-75"
      />

      {/* Radial Brand Orange Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-orange-600/15 rounded-full blur-[140px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-5xl text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-600/10 border border-orange-500/30 text-orange-400 text-xs font-mono font-semibold uppercase tracking-wider shadow-sm">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
          {t('hero.badge')}
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-[1.15] max-w-4xl mx-auto">
          {t('hero.title')}
        </h1>

        <p className="text-base md:text-xl text-[#C0C0C5] max-w-2xl mx-auto leading-relaxed font-normal">
          {t('hero.subtitle')}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link
            href="/register"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#FF6A00] text-white font-bold text-sm hover:bg-orange-600 active:scale-[0.98] transition-all shadow-xl shadow-orange-600/25 flex items-center justify-center gap-2"
          >
            {t('hero.cta')} →
          </Link>

          <a
            href="#architecture"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-white font-semibold text-sm hover:bg-zinc-800 transition-colors flex items-center justify-center"
          >
            {t('hero.secondary')}
          </a>
        </div>
      </div>
    </section>
  );
};
