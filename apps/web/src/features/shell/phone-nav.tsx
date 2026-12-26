import React, { useRef } from 'react';
import Link from 'next/link';
import { ListIcon } from '@phosphor-icons/react/ssr';
import { ProfileDto } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { useLogout } from '@/features/auth';
import { LogoutButton, NavItem, Person, Unread } from './nav-items';
import { NavLinks } from './use-nav-links';

const MENU_ID = 'more-menu';
// The browser closes a popover on Escape or a click outside. The installed React types do not know it yet.
const popover = { popover: 'auto' } as object;
const popoverButton = { popoverTarget: MENU_ID } as object;

/** So many pages have their own tab. The others are behind "More". */
const TABS = 4;
const tabStyles =
  'relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-text-muted hover:text-text-light';

interface PhoneNavProps extends NavLinks {
  me: ProfileDto;
  unread: number;
  logout: ReturnType<typeof useLogout>;
}

/** The tabs at the bottom of a phone, and the menu behind "More". */
export function PhoneNav({ me, work, studio, account, isActive, unread, logout }: PhoneNavProps) {
  const menu = useRef<HTMLDivElement>(null);
  const links = [...work, ...studio, ...account];
  const tabs = links.slice(0, TABS);
  const more = links.slice(TABS);
  const hasMoreActive = more.some(({ href }) => isActive(href));
  const activeTab = hasMoreActive ? tabs.length : tabs.findIndex(({ href }) => isActive(href));

  return (
    <>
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
        <Person me={me} />
        {more.map((link) => (
          <NavItem
            key={link.href}
            link={link}
            isActive={isActive(link.href)}
            unread={unread}
            onClick={() => menu.current?.hidePopover()}
          />
        ))}
        <LogoutButton logout={logout} />
      </div>
    </>
  );
}
