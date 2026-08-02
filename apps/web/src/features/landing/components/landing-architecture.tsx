'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useLanguage } from '../context/language-context';

interface ArchItem {
  id: string;
  titleKey: string;
  descKey: string;
  gifSrc: string;
  badge: string;
}

const ARCH_ITEMS: ArchItem[] = [
  {
    id: 'resolution',
    titleKey: 'arch.resolution',
    descKey: 'arch.resolution_desc',
    gifSrc: '/assets/resolution.gif',
    badge: 'MULTI-TENANCY',
  },
  {
    id: 'decoupled',
    titleKey: 'arch.decoupled',
    descKey: 'arch.decoupled_desc',
    gifSrc: '/assets/decoupled.gif',
    badge: 'EVENT-BUS',
  },
  {
    id: 'domain',
    titleKey: 'arch.domain',
    descKey: 'arch.domain_desc',
    gifSrc: '/assets/domain.gif',
    badge: 'EDGE ROUTING',
  },
  {
    id: 'http',
    titleKey: 'arch.http',
    descKey: 'arch.http_desc',
    gifSrc: '/assets/http.gif',
    badge: 'SECURITY',
  },
  {
    id: 'invite',
    titleKey: 'arch.invite',
    descKey: 'arch.invite_desc',
    gifSrc: '/assets/member-invite.gif',
    badge: 'AUTH SERVICE',
  },
  {
    id: 'rbac',
    titleKey: 'arch.rbac',
    descKey: 'arch.rbac_desc',
    gifSrc: '/assets/role-base.gif',
    badge: 'PERMISSIONS',
  },
];

export const LandingArchitecture: React.FC = () => {
  const { t } = useLanguage();
  const [selectedGif, setSelectedGif] = useState<ArchItem | null>(null);

  return (
    <section id="architecture" className="relative z-10 py-24 border-t border-zinc-800/80 bg-[#090909]/60">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="px-3 py-1 rounded-full bg-orange-600/10 border border-orange-500/30 text-orange-400 text-xs font-mono font-semibold uppercase tracking-wider mb-4 inline-block">
            ARCHITECTURE & INFRASTRUCTURE
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
            {t('arch.title')}
          </h2>
          <p className="text-sm md:text-base text-[#C0C0C5]">
            {t('arch.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ARCH_ITEMS.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelectedGif(item)}
              className="group relative rounded-2xl bg-[#121212] border border-zinc-800 hover:border-orange-500/50 p-5 transition-all duration-300 hover:shadow-xl hover:shadow-orange-600/10 cursor-pointer overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-orange-400 font-bold">
                    {item.badge}
                  </span>
                  <span className="text-xs text-zinc-500 group-hover:text-orange-400 transition-colors font-mono">
                    Inspect ↗
                  </span>
                </div>

                <h3 className="text-lg font-bold text-white group-hover:text-orange-400 transition-colors mb-2">
                  {t(item.titleKey)}
                </h3>
                <p className="text-xs text-[#C0C0C5] leading-relaxed mb-4">
                  {t(item.descKey)}
                </p>
              </div>

              {/* GIF Preview Frame */}
              <div className="relative w-full h-44 rounded-xl overflow-hidden border border-zinc-800/80 bg-black/50 group-hover:border-zinc-700 transition-colors">
                <Image
                  src={item.gifSrc}
                  alt={t(item.titleKey)}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  unoptimized
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* High Resolution Inspection Modal */}
      {selectedGif && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-4xl bg-[#121212] border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-xs font-mono text-orange-400">{selectedGif.badge}</span>
                <h3 className="text-xl font-bold text-white">{t(selectedGif.titleKey)}</h3>
              </div>
              <button
                onClick={() => setSelectedGif(null)}
                className="w-8 h-8 rounded-full bg-zinc-800 text-white font-bold flex items-center justify-center hover:bg-orange-600 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="relative w-full h-[450px] rounded-xl overflow-hidden border border-zinc-800 bg-black">
              <Image
                src={selectedGif.gifSrc}
                alt={t(selectedGif.titleKey)}
                fill
                className="object-contain"
                unoptimized
              />
            </div>

            <p className="text-xs text-[#C0C0C5] font-mono">{t(selectedGif.descKey)}</p>
          </div>
        </div>
      )}
    </section>
  );
};
