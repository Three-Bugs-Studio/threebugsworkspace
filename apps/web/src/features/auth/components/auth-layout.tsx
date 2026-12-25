import React from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/wordmark';
import { Screen } from '@/features/landing/components/screen';
import dashboardDark from '@/features/landing/screens/dashboard-dark.webp';
import dashboardLight from '@/features/landing/screens/dashboard-light.webp';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle }) => {
  return (
    <div className="stripes flex min-h-screen lg:p-6">
      <div className="grid w-full overflow-hidden border-line bg-bg-card lg:grid-cols-[minmax(27rem,2fr)_3fr] lg:rounded-2xl lg:border lg:shadow-2xl">
        <div className="flex min-w-0 flex-col px-5 py-4 sm:p-8">
          <header>
            <Link href="/" aria-label="Three Bugs Workspace, home" className="inline-block">
              <Wordmark />
            </Link>
          </header>

          <main className="underlined-fields m-auto w-full max-w-sm py-10">
            <h1 className="text-balance text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mb-8 mt-2 text-sm text-text-muted">{subtitle}</p>
            {children}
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

        <aside className="stripes relative hidden overflow-hidden border-l border-line lg:block">
          <div className="p-10 xl:p-14">
            <p className="text-balance text-4xl font-semibold tracking-tight xl:text-5xl">
              Every project, <span className="text-zinc-400">in clear view.</span>
            </p>
            <p className="mt-4 max-w-md text-text-muted">The studio moves the work. The client sees it move.</p>
          </div>
          <Screen
            dark={dashboardDark}
            light={dashboardLight}
            alt=""
            sizes="1100px"
            className="absolute left-[8%] top-80 w-[68.75rem] max-w-none origin-top-left -rotate-12 rounded-2xl border border-line shadow-2xl"
          />
        </aside>
      </div>
    </div>
  );
};
