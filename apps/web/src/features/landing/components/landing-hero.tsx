'use client';

import React from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';

const Dither = dynamic(() => import('./dither-waves'), { ssr: false });

export const LandingHero: React.FC = () => {
  return (
    <section className="relative overflow-hidden border-b border-white/10 bg-[#090909] pt-12 pb-16 md:pt-20 md:pb-28 min-h-[85vh] flex items-center">
      {/* Silky Smooth Interactive Dither Wave Shader Background */}
      <div className="absolute inset-0 z-0 opacity-45 pointer-events-auto">
        <Dither
          waveSpeed={0.03}
          waveFrequency={2.0}
          waveAmplitude={0.25}
          waveColor={[1.0, 0.415, 0.0]}
          colorNum={8}
          pixelSize={2}
          enableMouseInteraction={true}
          mouseRadius={1.2}
        />
      </div>

      {/* Soft Backdrop Gradient overlay for 100% high-contrast text readability */}
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#090909]/75 via-[#090909]/45 to-[#090909] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-6 w-full">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF6A00]/40 bg-[#FF6A00]/10 px-3.5 py-1 text-xs font-semibold text-[#FF6A00]">
            <Image
              src="/favicon-32x32.png"
              alt="Logo"
              width={16}
              height={16}
              className="h-4 w-4 rounded-sm"
            />
            Three Bugs Studio Platform v1.0
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#F5F5F3] sm:text-5xl md:text-6xl leading-tight font-display drop-shadow-md">
            Software Delivery for <span className="text-[#FF6A00]">Studios & Clients</span>
          </h1>

          <p className="hero-slogan mt-5 text-base sm:text-lg leading-relaxed text-[#C0C0C5] font-medium drop-shadow">
            Multi-tenant workspace management, client portals, custom domain routing, and RBAC security in a unified modular platform.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="/register"
              className="btn-stacked w-full sm:w-auto rounded-xl bg-[#FF6A00] border border-[#FF6A00] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-[#FF6A00]/30 transition hover:bg-[#FF6A00]"
            >
              Launch Studio Workspace
            </a>
            <a
              href="#architecture"
              className="btn-stacked w-full sm:w-auto rounded-xl border border-white/15 bg-[#121212] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[#F5F5F3] transition hover:bg-[#1a1a1a]"
            >
              Explore Architecture
            </a>
          </div>
        </div>

        {/* Dashboard Mockup Card */}
        <div className="relative mt-12 rounded-xl border border-white/10 bg-[#121212]/95 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 px-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80"></span>
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80"></span>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80"></span>
              <span className="ml-2 font-mono text-xs text-[#C0C0C5]">app.threebugs.studio/organizations/acme-inc</span>
            </div>
            <span className="rounded bg-[#FF6A00]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF6A00]">
              TENANT: ACME_CORP
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-left">
            <div className="rounded-lg border border-white/10 bg-[#090909]/90 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-[#C0C0C5]">Workspaces</span>
              <p className="mt-1 text-xl font-bold text-[#F5F5F3]">8 Active</p>
              <span className="text-[10px] text-emerald-400">Strictly Isolated</span>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#090909]/90 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-[#C0C0C5]">Pending Invites</span>
              <p className="mt-1 text-xl font-bold text-[#FF6A00]">4 Invited</p>
              <span className="text-[10px] text-[#FF6A00]">24-byte Hex Token</span>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#090909]/90 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-[#C0C0C5]">Custom Domain</span>
              <p className="mt-1 text-xl font-bold text-[#F5F5F3]">app.acme.com</p>
              <span className="text-[10px] text-emerald-400">DNS TXT Verified</span>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#090909]/90 p-3.5">
              <span className="text-[11px] font-semibold uppercase text-[#C0C0C5]">Auth Strategy</span>
              <p className="mt-1 text-xl font-bold text-[#F5F5F3]">HttpOnly Cookie</p>
              <span className="text-[10px] text-[#FF6A00]">SameSite=Lax (No LocalStorage)</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
