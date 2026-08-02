'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLanguage } from '../context/language-context';

export const LandingFooter: React.FC = () => {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-zinc-800/80 bg-[#090909] text-[#C0C0C5] text-xs font-sans">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-3">
              <Image
                src="/apple-touch-icon.png"
                alt="Three Bugs Studio Logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg border border-white/15 shadow-sm"
              />
              <span className="text-base font-bold tracking-tight text-white">
                Three Bugs <span className="text-[#FF6A00]">Workspace</span>
              </span>
            </div>
            <p className="text-xs text-[#C0C0C5] max-w-sm leading-relaxed font-normal">
              {t('footer.tagline')}
            </p>
            <div className="flex items-center gap-2 pt-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-mono text-emerald-400">{t('footer.status')}</span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white mb-3">Product</h4>
            <ul className="space-y-2 text-xs font-normal">
              <li><a href="#features" className="hover:text-white transition-colors">{t('nav.capabilities')}</a></li>
              <li><a href="#architecture" className="hover:text-white transition-colors">{t('nav.architecture')}</a></li>
              <li><a href="#pricing" className="hover:text-white transition-colors">{t('nav.pricing')}</a></li>
              <li><a href="#faq" className="hover:text-white transition-colors">{t('nav.faq')}</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white mb-3">Platform</h4>
            <ul className="space-y-2 text-xs font-normal">
              <li><Link href="/login" className="hover:text-white transition-colors">{t('nav.login')}</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors">{t('nav.launch')}</Link></li>
              <li><a href="#" className="hover:text-white transition-colors">{t('footer.privacy')}</a></li>
              <li><a href="#" className="hover:text-white transition-colors">{t('footer.terms')}</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-zinc-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-zinc-500">
          <p>&copy; {new Date().getFullYear()} Three Bugs Studio. All rights reserved.</p>
          <p className="text-[11px]">Designed for high-velocity software engineering teams.</p>
        </div>
      </div>
    </footer>
  );
};
