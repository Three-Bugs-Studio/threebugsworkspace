'use client';

import React from 'react';
import { useLanguage } from '../context/language-context';

export const LanguageToggle: React.FC = () => {
  const { lang, changeLanguage, isChanging } = useLanguage();

  const handleToggle = () => {
    changeLanguage(lang === 'en' ? 'vi' : 'en');
  };

  return (
    <button
      onClick={handleToggle}
      disabled={isChanging}
      title="Switch Language (English / Tiếng Việt)"
      className="group relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/50 text-xs font-mono text-[#F5F5F3] transition-all duration-200 shadow-sm active:scale-95 overflow-hidden cursor-pointer disabled:opacity-50"
    >
      <span className="text-sm">{lang === 'en' ? '🇺🇸' : '🇻🇳'}</span>
      <span className="font-semibold tracking-wider transition-all duration-300">
        {lang === 'en' ? 'EN' : 'VI'}
      </span>
      <span className="text-[10px] text-zinc-500 font-normal">
        {lang === 'en' ? 'VI' : 'EN'}
      </span>
    </button>
  );
};
