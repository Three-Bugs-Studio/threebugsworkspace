'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ApiError } from '@threebugs/sdk';
import { Button, cn, ErrorMessage } from '@threebugs/ui';
import { useCanManagePeople, useLogout, useMe } from '@/features/auth';

const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/projects', label: 'Projects' },
] as const;

const PEOPLE_LINK = { href: '/people', label: 'People' } as const;

/** The frame around every page that needs a login. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, error, refetch } = useMe();
  const logout = useLogout();
  const links = useCanManagePeople() ? [...LINKS, PEOPLE_LINK] : LINKS;
  const isLoggedOut = error instanceof ApiError && error.status === 401;

  useEffect(() => {
    if (isLoggedOut) router.replace('/login');
  }, [isLoggedOut, router]);

  if (isLoggedOut || !me) {
    return (
      <main className="mx-auto max-w-md p-8">
        {error && !isLoggedOut ? (
          <ErrorMessage error={error} onRetry={() => refetch()} />
        ) : (
          <p role="status" className="text-center font-mono text-sm text-text-muted">
            Loading…
          </p>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg-card p-4 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:gap-6 md:border-b-0 md:border-r">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold">
          <Image src="/logo.svg" alt="" width={39} height={26} />
          Three Bugs
        </Link>

        <nav aria-label="Main" className="order-last flex w-full gap-1 md:order-none md:flex-col">
          {links.map(({ href, label }) => {
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'border-b-2 border-transparent px-3 py-2 font-mono text-xs uppercase tracking-wider text-text-muted hover:text-text-light md:border-b-0 md:border-l-2',
                  isActive && 'border-brand-orange text-text-light',
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-3 md:ml-0 md:mt-auto md:block md:space-y-3">
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm font-medium">{me.name}</p>
            <p className="truncate text-xs text-text-muted">{me.email}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Log out
          </Button>
          <ErrorMessage error={logout.error} />
        </div>
      </aside>

      <main className="swiss-grid min-w-0 p-4 sm:p-8">
        {me.organizationId ? (
          children
        ) : (
          <p className="text-text-muted">
            You are not part of a studio right now. Ask the studio to invite {me.email}, then open the link in that
            email.
          </p>
        )}
      </main>
    </div>
  );
}
