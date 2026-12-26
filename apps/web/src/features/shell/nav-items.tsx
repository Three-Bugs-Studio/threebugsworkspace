import React from 'react';
import Link from 'next/link';
import { SignOutIcon } from '@phosphor-icons/react/ssr';
import { ProfileDto } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { useLogout } from '@/features/auth';
import { NavLink } from './use-nav-links';

export const itemStyles =
  'group relative flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-text-muted hover:bg-white/5 hover:text-text-light md:h-10 md:px-2.5';
export const iconStyles =
  'h-5 w-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:scale-115 motion-safe:group-active:scale-90';

/** The text of a menu item. In the small sidebar it is a tooltip instead. */
export function NavLabel({ label, isSmall }: { label: string; isSmall?: boolean }) {
  return (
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
}

interface NavItemProps {
  link: NavLink;
  isActive: boolean;
  unread: number;
  isSmall?: boolean;
  onClick?: () => void;
}

/** One page in the sidebar, or in the "More" menu on phones. */
export function NavItem({ link: { href, label, icon: Icon }, isActive, unread, isSmall, onClick }: NavItemProps) {
  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      onClick={onClick}
      className={cn(itemStyles, isActive && 'bg-white/10 text-text-light md:bg-transparent')}
    >
      <Icon
        aria-hidden
        weight={isActive ? 'fill' : 'duotone'}
        className={cn(iconStyles, isActive && 'text-brand-orange')}
      />
      <NavLabel label={label} isSmall={isSmall} />
      {href === '/chat' && (
        <Unread count={unread} className={cn('ml-auto', isSmall && 'md:absolute md:right-0 md:top-0')} />
      )}
    </Link>
  );
}

export function LogoutButton({ logout, isSmall }: { logout: ReturnType<typeof useLogout>; isSmall?: boolean }) {
  return (
    <button
      type="button"
      disabled={logout.isPending}
      data-leaves-page
      onClick={() => logout.mutate()}
      className={cn(itemStyles, 'w-full disabled:opacity-50')}
    >
      <SignOutIcon weight="duotone" aria-hidden className={iconStyles} />
      <NavLabel label="Log out" isSmall={isSmall} />
    </button>
  );
}

/** Who is logged in. */
export function Person({ me, isSmall }: { me: ProfileDto; isSmall?: boolean }) {
  return (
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
}

/** The number of unread chat messages. */
export function Unread({ count, className }: { count: number; className?: string }) {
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
