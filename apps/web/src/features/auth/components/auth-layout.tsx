'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle }) => {
  return (
    <div className="relative min-h-screen w-full bg-[#090909] text-[#F5F5F3] flex flex-col justify-between p-4 sm:p-6 overflow-hidden">
      {/* CRT Scanline and ambient background glows */}
      <div className="crt-scanline pointer-events-none fixed inset-0 z-50 opacity-20" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-orange-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header logo */}
      <header className="relative z-10 w-full max-w-7xl mx-auto flex items-center justify-between py-4">
        <Link href="/" className="flex items-center gap-2 group">
          <Image
            src="/favicon_io_threebugs/favicon-32x32.png"
            alt="Three Bugs Studio"
            width={28}
            height={28}
            className="rounded-md transition-transform group-hover:scale-105"
          />
          <span className="font-mono font-bold text-lg text-white tracking-tight">
            Three Bugs <span className="text-[#FF6A00]">Workspace</span>
          </span>
        </Link>

        <Link
          href="/"
          className="text-xs font-mono text-[#C0C0C5] hover:text-white transition-colors border border-zinc-800 rounded-lg px-3 py-1.5 bg-[#121212]/80"
        >
          ← Back to home
        </Link>
      </header>

      {/* Main Glassmorphic Container */}
      <main className="relative z-10 my-auto w-full max-w-md mx-auto py-8">
        <div className="bg-[#121212]/90 border border-zinc-800/80 rounded-2xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-white tracking-tight mb-1">{title}</h1>
            <p className="text-xs text-[#C0C0C5] leading-relaxed">{subtitle}</p>
          </div>

          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto text-center py-4 text-xs font-mono text-zinc-600">
        &copy; {new Date().getFullYear()} Three Bugs Studio. All rights reserved. Secure HttpOnly cookie auth.
      </footer>
    </div>
  );
};
