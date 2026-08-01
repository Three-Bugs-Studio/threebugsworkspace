import React from 'react';
import Image from 'next/image';

export const LandingNav: React.FC = () => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
        <div className="flex items-center gap-3">
          <Image
            src="/apple-touch-icon.png"
            alt="Three Bugs Workspace Logo"
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg border border-slate-700/60 shadow-md"
          />
          <span className="text-base font-bold tracking-tight text-white">
            Three Bugs <span className="text-indigo-400">Workspace</span>
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <a href="#features" className="transition hover:text-indigo-400">
            Capabilities
          </a>
          <a href="#architecture" className="transition hover:text-indigo-400">
            Architecture
          </a>
          <a href="#pricing" className="transition hover:text-indigo-400">
            Pricing
          </a>
          <a href="#faq" className="transition hover:text-indigo-400">
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <a
            href="/login"
            className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Log In
          </a>
          <a
            href="/register"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition hover:bg-indigo-500"
          >
            Launch Workspace
          </a>
        </div>
      </div>
    </header>
  );
};
