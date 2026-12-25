'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChartColumn,
  CreditCard,
  Folder,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquare,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react';
import { ApiError } from '@threebugs/sdk';
import { buttonStyles, cn, ErrorMessage, Loading } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { Logo } from '@/components/logo';
import { useCanEdit, useCanManagePeople, useIsOwner, useLogout, useMe } from '@/features/auth';
// Not from the index: the page in there needs this frame.
import { useChatRooms } from '@/features/chat/hooks/use-chat';
import { NotificationBell } from '@/features/notifications';

const DASHBOARD_LINK = { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard } as const;
const PROJECTS_LINK = { href: '/projects', label: 'Projects', icon: Folder } as const;
const TICKETS_LINK = { href: '/tickets', label: 'Tickets', icon: LifeBuoy } as const;
const CHAT_LINK = { href: '/chat', label: 'Chat', icon: MessageSquare } as const;
const IDEAS_LINK = { href: '/ideas', label: 'Ideas', icon: Lightbulb } as const;
const ANALYTICS_LINK = { href: '/analytics', label: 'Analytics', icon: ChartColumn } as const;
const PEOPLE_LINK = { href: '/people', label: 'People', icon: Users } as const;
const BILLING_LINK = { href: '/billing', label: 'Billing', icon: CreditCard } as const;
const AUDIT_LINK = { href: '/audit', label: 'Audit log', icon: ScrollText } as const;
const SETTINGS_LINK = { href: '/settings', label: 'Settings', icon: Settings } as const;

const MENU_ID = 'more-menu';
// The browser closes a popover on Escape or a click outside. The installed React types do not know it yet.
const popover = { popover: 'auto' } as object;
const popoverButton = { popoverTarget: MENU_ID } as object;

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
  const menu = useRef<HTMLDivElement>(null);
  // Without a payment only the page to pay works.
  const work = me?.isSuspended
    ? []
    : [DASHBOARD_LINK, PROJECTS_LINK, TICKETS_LINK, ...(isTeam ? [CHAT_LINK] : []), IDEAS_LINK];
  const studio = me?.isSuspended
    ? canManagePeople
      ? [BILLING_LINK]
      : []
    : [
        ...(isTeam ? [ANALYTICS_LINK] : []),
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
          <Loading />
        )}
      </main>
    );
  }

  const isOpen = Boolean(me.organizationId) && !me.isSuspended;

  const account = isOpen ? [SETTINGS_LINK] : [];
  const links = [...work, ...studio, ...account];
  const isActive = (href: string) => pathname.startsWith(href);
  const hasMoreActive = links.slice(4).some(({ href }) => isActive(href));

  const renderLink = ({ href, label, icon: Icon }: (typeof links)[number]) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? 'page' : undefined}
      onClick={() => menu.current?.hidePopover()}
      className={cn(
        'flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-text-muted hover:bg-white/5 hover:text-text-light md:h-10',
        isActive(href) && 'bg-white/10 text-text-light',
      )}
    >
      <Icon aria-hidden className={cn('h-4 w-4 shrink-0', isActive(href) && 'text-brand-orange')} />
      {label}
      {href === '/chat' && <Unread count={unread} className="ml-auto" />}
    </Link>
  );
  const logoutButton = (
    <button
      type="button"
      disabled={logout.isPending}
      onClick={() => logout.mutate()}
      className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-text-muted hover:bg-white/5 hover:text-text-light disabled:opacity-50 md:h-10"
    >
      <LogOut aria-hidden className="h-4 w-4 shrink-0" />
      Log out
    </button>
  );
  const person = (
    <div className="flex min-w-0 items-center gap-3 px-3 py-2">
      <Avatar name={me.name} url={me.avatarUrl} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{me.name}</p>
        <p className="truncate text-xs text-text-muted">{me.email}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#content"
        className={cn(
          buttonStyles(),
          'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:px-4 focus:py-2',
        )}
      >
        Skip to the content
      </a>
      <aside className="sticky top-0 z-30 border-b border-line bg-bg-card px-4 py-2 md:flex md:h-screen md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:p-3">
        <div className="flex items-center justify-between gap-2 md:mb-4 md:pl-3">
          <Link href="/dashboard" className="flex h-11 items-center gap-2 font-bold">
            <Logo className="h-7 w-10 shrink-0" />
            Three Bugs
          </Link>
          {isOpen && <NotificationBell />}
        </div>
        <nav aria-label="Main" className="hidden flex-1 flex-col gap-1 md:flex">
          {work.map(renderLink)}
          {studio.length > 0 && (
            <p className="mt-4 px-3 pb-1 text-xs font-medium text-text-muted">Studio</p>
          )}
          {studio.map(renderLink)}
          <div className="mt-auto space-y-1 border-t border-line pt-3">
            {account.map(renderLink)}
            {logoutButton}
            {person}
          </div>
        </nav>
        <ErrorMessage error={logout.error} />
      </aside>

      <nav
        aria-label="Main on phones"
        className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-line bg-bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {links.slice(0, 4).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? 'page' : undefined}
            className={cn(tabStyles, isActive(href) && 'text-text-light')}
          >
            <Icon aria-hidden className={cn('h-5 w-5', isActive(href) && 'text-brand-orange')} />
            {label}
            {href === '/chat' && <Unread count={unread} className="absolute left-1/2 top-1 ml-1" />}
          </Link>
        ))}
        <button
          type="button"
          {...popoverButton}
          className={cn(tabStyles, hasMoreActive && 'text-text-light')}
        >
          <Menu aria-hidden className={cn('h-5 w-5', hasMoreActive && 'text-brand-orange')} />
          More
        </button>
      </nav>
      <div
        ref={menu}
        id={MENU_ID}
        {...popover}
        role="region"
        aria-label="More"
        className="inset-x-2 bottom-20 top-auto m-0 max-h-[70vh] w-auto overflow-y-auto rounded-xl border border-line bg-bg-card p-2 text-text-light shadow-2xl md:hidden"
      >
        {person}
        {links.slice(4).map(renderLink)}
        {logoutButton}
      </div>

      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 px-4 pb-28 pt-6 focus:outline-none sm:px-6 md:pb-12 lg:px-8 lg:pt-8"
      >
        <div className="mx-auto max-w-7xl">
          {me.isSuspended && !(canManagePeople && pathname.startsWith('/billing')) ? (
            <div className="max-w-lg space-y-4">
              <h1 className="text-2xl font-bold">The studio is closed for now</h1>
              <p className="text-text-muted">
                The last payment failed. Nothing is deleted, and everything opens again after the
                payment.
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
              You are not part of a studio right now. Ask the studio to invite {me.email}, then open
              the link in that email.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

const tabStyles =
  'relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-text-muted hover:text-text-light';

function Unread({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        'rounded-full bg-brand-orange px-1.5 text-xs font-semibold text-black',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}
