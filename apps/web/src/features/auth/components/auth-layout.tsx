import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/logo';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle }) => {
  return (
    <div className="swiss-grid flex min-h-screen flex-col p-4 sm:p-6">
      <header className="mx-auto w-full max-w-7xl">
        <Link href="/" className="inline-flex h-11 items-center gap-2 font-bold">
          <Logo className="h-7 w-10 shrink-0" />
          Three Bugs Workspace
        </Link>
      </header>

      <main className="m-auto w-full max-w-md py-8">
        <div className="corner-brackets relative border border-line bg-bg-card p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mb-6 mt-2 text-sm text-text-muted">{subtitle}</p>
          {children}
        </div>
      </main>

      <footer className="flex justify-center gap-6 text-sm text-text-muted">
        <Link href="/privacy" className="rounded-md py-2.5 hover:text-text-light">
          Privacy
        </Link>
        <Link href="/terms" className="rounded-md py-2.5 hover:text-text-light">
          Terms
        </Link>
      </footer>
    </div>
  );
};
