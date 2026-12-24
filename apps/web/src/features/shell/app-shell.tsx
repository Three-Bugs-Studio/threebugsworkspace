'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Settings } from 'lucide-react';
import { ApiError } from '@threebugs/sdk';
import { Button, buttonStyles, cn, ErrorMessage } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { Logo } from '@/components/logo';
import { useCanEdit, useCanManagePeople, useIsOwner, useLogout, useMe } from '@/features/auth';
// Not from the index: the page in there needs this frame.
import { useChatRooms } from '@/features/chat/hooks/use-chat';
import { NotificationBell } from '@/features/notifications';

const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/projects', label: 'Projects' },
  { href: '/tickets', label: 'Tickets' },
  { href: '/ideas', label: 'Ideas' },
] as const;

const CHAT_LINK = { href: '/chat', label: 'Chat' } as const;
const ANALYTICS_LINK = { href: '/analytics', label: 'Analytics' } as const;
const PEOPLE_LINK = { href: '/people', label: 'People' } as const;
const BILLING_LINK = { href: '/billing', label: 'Billing' } as const;
const AUDIT_LINK = { href: '/audit', label: 'Audit log' } as const;

/** The frame around every page that needs a login. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, error, refetch } = useMe();
  const logout = useLogout();
  const canManagePeople = useCanManagePeople();
  const isOwner = useIsOwner();
  const isTeam = useCanEdit();
  const { data: rooms } = useChatRooms(isTeam && !me?.isSuspended);
  const unread = rooms?.reduce((sum, room) => sum + room.unread, 0) ?? 0;
  // Without a payment only the page to pay works.
  const links = me?.isSuspended
    ? canManagePeople ? [BILLING_LINK] : []
    : [
        ...LINKS,
        ...(isTeam ? [CHAT_LINK, ANALYTICS_LINK] : []),
        ...(canManagePeople ? [PEOPLE_LINK, BILLING_LINK] : []),
        ...(isOwner ? [AUDIT_LINK] : []),
      ];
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

  const isOpen = Boolean(me.organizationId) && !me.isSuspended;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg-card p-4 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:gap-6 md:border-b-0 md:border-r">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold">
          <Logo className="h-7 w-10 shrink-0" />
          <span className="sr-only sm:not-sr-only">Three Bugs</span>
        </Link>

        <nav aria-label="Main" className="order-last flex w-full justify-between gap-3 overflow-x-auto md:order-none md:justify-start md:gap-1 md:flex-col">
          {links.map(({ href, label }) => {
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap border-b-2 border-transparent px-1 py-2 font-mono text-xs uppercase text-text-muted hover:text-text-light md:px-3 md:tracking-wider md:border-b-0 md:border-l-2',
                  isActive && 'border-brand-orange text-text-light',
                )}
              >
                {label}
                {href === '/chat' && unread > 0 && (
                  <span className="ml-1.5 rounded-full bg-brand-orange px-1.5 text-[11px] text-black">
                    {unread}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-3 md:ml-0 md:mt-auto md:block md:space-y-3">
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <Avatar name={me.name} url={me.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{me.name}</p>
              <p className="truncate text-xs text-text-muted">{me.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isOpen && <NotificationBell />}
            {isOpen && (
              <Link href="/settings" aria-label="Settings" className={buttonStyles('secondary', 'sm')}>
                <Settings aria-hidden className="h-4 w-4" />
              </Link>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              Log out
            </Button>
          </div>
          <ErrorMessage error={logout.error} />
        </div>
      </aside>

      <main className="swiss-grid min-w-0 p-4 sm:p-8">
        {me.isSuspended && !(canManagePeople && pathname.startsWith('/billing')) ? (
          <div className="max-w-lg space-y-4">
            <h1 className="text-2xl font-bold">The studio is closed for now</h1>
            <p className="text-text-muted">
              The last payment failed. Nothing is deleted, and everything opens again after the payment.
              {!canManagePeople && ' Please ask an owner of the studio.'}
            </p>
            {canManagePeople && (
              <Link href="/billing" className={buttonStyles()}>
                Go to billing
              </Link>
            )}
          </div>
        ) : me.organizationId ? (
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
