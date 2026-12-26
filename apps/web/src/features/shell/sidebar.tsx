import React from 'react';
import Link from 'next/link';
import { SidebarSimpleIcon } from '@phosphor-icons/react/ssr';
import { ProfileDto } from '@threebugs/types';
import { cn, ErrorMessage } from '@threebugs/ui';
import { Logo } from '@/components/logo';
import { useLogout } from '@/features/auth';
import { NotificationBell } from '@/features/notifications';
import { iconStyles, itemStyles, LogoutButton, NavItem, NavLabel, Person } from './nav-items';
import { NavMarker } from './nav-marker';
import { NavLink, NavLinks } from './use-nav-links';

interface SidebarProps extends NavLinks {
  me: ProfileDto;
  unread: number;
  logout: ReturnType<typeof useLogout>;
  isSmall: boolean;
  onToggle: () => void;
}

/** The menu on the left. On phones only its head stays, as a bar at the top. */
export function Sidebar({ me, work, studio, account, isActive, unread, logout, isSmall, onToggle }: SidebarProps) {
  const renderLink = (link: NavLink) => (
    <NavItem key={link.href} link={link} isActive={isActive(link.href)} unread={unread} isSmall={isSmall} />
  );

  return (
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
        {me.organizationId && <NotificationBell />}
      </div>
      <nav aria-label="Main" className="relative hidden flex-1 flex-col gap-1 md:flex">
        <NavMarker key={work.length + studio.length + account.length} />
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
          <button type="button" onClick={onToggle} className={cn(itemStyles, 'w-full')}>
            <SidebarSimpleIcon weight="duotone" aria-hidden className={iconStyles} />
            <NavLabel label={isSmall ? 'Expand menu' : 'Collapse menu'} isSmall={isSmall} />
          </button>
          {account.map(renderLink)}
          <LogoutButton logout={logout} isSmall={isSmall} />
          <Person me={me} isSmall={isSmall} />
        </div>
      </nav>
      <ErrorMessage error={logout.error} />
    </aside>
  );
}
