'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChartBarIcon,
  ChatsCircleIcon,
  CreditCardIcon,
  FolderIcon,
  GearSixIcon,
  LightbulbIcon,
  ListIcon,
  ScrollIcon,
  SidebarSimpleIcon,
  SignOutIcon,
  SquaresFourIcon,
  TicketIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/ssr';
import { ApiError } from '@threebugs/sdk';
import { buttonStyles, cn, ErrorMessage, Loading } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { Logo } from '@/components/logo';
import { useCanEdit, useCanManagePeople, useIsOwner, useLogout, useMe } from '@/features/auth';
// Not from the index: the page in there needs this frame.
import { useChatRooms } from '@/features/chat/hooks/use-chat';
import { NotificationBell } from '@/features/notifications';
import { NavMarker } from './nav-marker';

const DASHBOARD_LINK = { href: '/dashboard', label: 'Dashboard', icon: SquaresFourIcon } as const;
const PROJECTS_LINK = { href: '/projects', label: 'Projects', icon: FolderIcon } as const;
const TICKETS_LINK = { href: '/tickets', label: 'Tickets', icon: TicketIcon } as const;
const CHAT_LINK = { href: '/chat', label: 'Chat', icon: ChatsCircleIcon } as const;
const IDEAS_LINK = { href: '/ideas', label: 'Ideas', icon: LightbulbIcon } as const;
const ANALYTICS_LINK = { href: '/analytics', label: 'Analytics', icon: ChartBarIcon } as const;
const PEOPLE_LINK = { href: '/people', label: 'People', icon: UsersThreeIcon } as const;
const BILLING_LINK = { href: '/billing', label: 'Billing', icon: CreditCardIcon } as const;
const AUDIT_LINK = { href: '/audit', label: 'Audit log', icon: ScrollIcon } as const;
const SETTINGS_LINK = { href: '/settings', label: 'Settings', icon: GearSixIcon } as const;

const SMALL_KEY = 'small-sidebar';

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
  // The server never draws the sidebar, so reading the browser's storage here is safe.
  const [isSmall, setIsSmall] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem(SMALL_KEY) === '1',
  );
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
  const tabs = links.slice(0, 4);
  const activeTab = hasMoreActive ? tabs.length : tabs.findIndex(({ href }) => isActive(href));

  const toggleSmall = () => {
    localStorage.setItem(SMALL_KEY, isSmall ? '0' : '1');
    setIsSmall(!isSmall);
  };
  /** The text of a sidebar item. In the small sidebar it is a tooltip instead. */
  const renderLabel = (label: string) => (
    <>
      <span
        className={cn(
          'min-w-0 overflow-hidden whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-150',
          isSmall ? 'md:opacity-0' : 'motion-safe:delay-100',
        )}
      >
        {label}
      </span>
      {isSmall && (
        // Fixed without a place stays where it is, but the sidebar does not cut it off.
        <span
          aria-hidden
          className="pointer-events-none fixed z-50 ml-12 hidden whitespace-nowrap rounded-md border border-line bg-bg-card px-2.5 py-1.5 text-xs text-text-light opacity-0 shadow-xl group-hover:opacity-100 group-hover:delay-300 group-focus-visible:opacity-100 motion-safe:-translate-x-1 motion-safe:transition motion-safe:group-hover:translate-x-0 motion-safe:group-focus-visible:translate-x-0 md:block"
        >
          {label}
        </span>
      )}
    </>
  );

  const renderLink = ({ href, label, icon: Icon }: (typeof links)[number]) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? 'page' : undefined}
      onClick={() => menu.current?.hidePopover()}
      className={cn(itemStyles, isActive(href) && 'bg-white/10 text-text-light md:bg-transparent')}
    >
      <Icon
        aria-hidden
        weight={isActive(href) ? 'fill' : 'duotone'}
        className={cn(iconStyles, isActive(href) && 'text-brand-orange')}
      />
      {renderLabel(label)}
      {href === '/chat' && (
        <Unread
          count={unread}
          className={cn('ml-auto', isSmall && 'md:absolute md:right-0 md:top-0')}
        />
      )}
    </Link>
  );
  const logoutButton = (
    <button
      type="button"
      disabled={logout.isPending}
      onClick={() => logout.mutate()}
      className={cn(itemStyles, 'w-full disabled:opacity-50')}
    >
      <SignOutIcon weight="duotone" aria-hidden className={iconStyles} />
      {renderLabel('Log out')}
    </button>
  );
  const person = (
    <div className={cn('flex min-w-0 items-center gap-3 px-3 py-2', isSmall && 'md:px-1')}>
      <Avatar name={me.name} url={me.avatarUrl} />
      <div
        className={cn(
          'min-w-0 motion-safe:transition-opacity motion-safe:duration-150',
          isSmall ? 'md:opacity-0' : 'motion-safe:delay-100',
        )}
      >
        <p className="truncate text-sm font-medium">{me.name}</p>
        <p className="truncate text-xs text-text-muted">{me.email}</p>
      </div>
    </div>
  );

  return (
    <div
      style={{ '--sidebar': isSmall ? '4.8125rem' : '15.75rem' } as React.CSSProperties}
      className="min-h-screen motion-safe:transition-[grid-template-columns] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] md:grid md:grid-cols-[var(--sidebar)_minmax(0,1fr)]"
    >
      <a
        href="#content"
        className={cn(
          buttonStyles(),
          'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:px-4 focus:py-2',
        )}
      >
        Skip to the content
      </a>
      <aside className="sticky top-0 z-30 border-b border-line bg-bg-card px-4 py-2 md:top-3 md:my-3 md:ml-3 md:flex md:h-[calc(100vh-1.5rem)] md:flex-col md:overflow-y-auto md:overflow-x-hidden md:rounded-2xl md:border md:p-3">
        <div
          className={cn(
            'flex items-center justify-between gap-2 md:mb-4',
            isSmall ? 'md:flex-col' : 'md:pl-3',
          )}
        >
          <Link href="/dashboard" className="flex h-11 items-center gap-2 font-bold">
            <Logo className="h-7 w-10 shrink-0" />
            <span className={cn('whitespace-nowrap', isSmall && 'md:sr-only')}>Three Bugs</span>
          </Link>
          {isOpen && <NotificationBell />}
        </div>
        <nav aria-label="Main" className="relative hidden flex-1 flex-col gap-1 md:flex">
          <NavMarker key={links.length} />
          {work.map(renderLink)}
          {studio.length > 0 && (
            <p
              className={cn(
                'mt-4 overflow-hidden px-2.5 pb-1 text-xs font-medium text-text-muted motion-safe:transition-opacity',
                isSmall && 'opacity-0',
              )}
            >
              Studio
            </p>
          )}
          {studio.map(renderLink)}
          <div className="mt-auto space-y-1 border-t border-line pt-3">
            <button type="button" onClick={toggleSmall} className={cn(itemStyles, 'w-full')}>
              <SidebarSimpleIcon weight="duotone" aria-hidden className={iconStyles} />
              {renderLabel(isSmall ? 'Expand menu' : 'Collapse menu')}
            </button>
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
        {activeTab >= 0 && (
          <span
            aria-hidden
            style={{ width: `${100 / (tabs.length + 1)}%`, translate: `${activeTab * 100}% 0` }}
            className="absolute left-0 top-0 h-0.5 bg-brand-orange motion-safe:transition-[translate] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        )}
        {tabs.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? 'page' : undefined}
            className={cn(tabStyles, isActive(href) && 'text-text-light')}
          >
            <Icon
              aria-hidden
              weight={isActive(href) ? 'fill' : 'duotone'}
              className={cn('h-6 w-6', isActive(href) && 'text-brand-orange')}
            />
            {label}
            {href === '/chat' && <Unread count={unread} className="absolute left-1/2 top-1 ml-1" />}
          </Link>
        ))}
        <button
          type="button"
          {...popoverButton}
          className={cn(tabStyles, hasMoreActive && 'text-text-light')}
        >
          <ListIcon
            weight="bold"
            aria-hidden
            className={cn('h-6 w-6', hasMoreActive && 'text-brand-orange')}
          />
          More
        </button>
      </nav>
      <div
        ref={menu}
        id={MENU_ID}
        {...popover}
        role="region"
        aria-label="More"
        className="sheet inset-x-2 bottom-20 top-auto m-0 max-h-[70vh] w-auto overflow-y-auto rounded-xl border border-line bg-bg-card p-2 text-text-light shadow-2xl md:hidden"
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

const itemStyles =
  'group relative flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-text-muted hover:bg-white/5 hover:text-text-light md:h-10 md:px-2.5';
const iconStyles =
  'h-5 w-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:scale-115 motion-safe:group-active:scale-90';
const tabStyles =
  'relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-text-muted hover:text-text-light';

function Unread({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      // A new number pops in again.
      key={count}
      className={cn(
        'badge-pop rounded-full bg-brand-orange px-1.5 text-xs font-semibold text-black',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}
