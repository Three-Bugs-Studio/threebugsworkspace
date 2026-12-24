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
    <div className="swiss-grid flex min-h-screen flex-col p-4 sm:p-6">
      <header className="mx-auto w-full max-w-7xl">
        <Link href="/" className="inline-flex items-center gap-2 font-bold">
          <Image src="/logo.svg" alt="" width={42} height={28} />
          Three Bugs Workspace
        </Link>
      </header>

      <main className="m-auto w-full max-w-md py-8">
        <div className="corner-brackets relative border border-line bg-bg-card p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-text-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
};
