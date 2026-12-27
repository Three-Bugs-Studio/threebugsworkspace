'use client';

import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ApiError } from '@threebugs/sdk';
import { buttonStyles, cn, ErrorMessage, Loading } from '@threebugs/ui';
import { useCanEdit, useLogout, useMe } from '@/features/auth';
// Not from the index: the page in there needs this frame.
import { useChatRooms } from '@/features/chat/hooks/use-chat';
import { DeleteAccountSection } from '@/features/settings/components/delete-account-section';
import { GuideCard } from '@/features/guide';
import { NeedsTwoFactor } from './needs-two-factor';
import { NoStudio } from './no-studio';
import { PhoneNav } from './phone-nav';
import { Sidebar } from './sidebar';
import { useNavLinks } from './use-nav-links';

const SMALL_KEY = 'small-sidebar';

/** The frame around every page that needs a login. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me, error, refetch } = useMe();
  const logout = useLogout();
  const links = useNavLinks();
  const { data: rooms } = useChatRooms(useCanEdit() && !me?.needsTwoFactor);
  const unread = rooms?.reduce((sum, room) => sum + room.unread, 0) ?? 0;
  // The server never draws the sidebar, so reading the browser's storage here is safe.
  const [isSmall, setIsSmall] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem(SMALL_KEY) === '1',
  );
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

  if (me.needsTwoFactor) {
    // Everything was refused until now, so all of it has to load again.
    return <NeedsTwoFactor me={me} onDone={() => queryClient.invalidateQueries()} />;
  }

  const toggleSmall = () => {
    localStorage.setItem(SMALL_KEY, isSmall ? '0' : '1');
    setIsSmall(!isSmall);
  };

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
      <Sidebar {...links} me={me} unread={unread} logout={logout} isSmall={isSmall} onToggle={toggleSmall} />
      <PhoneNav {...links} me={me} unread={unread} logout={logout} />

      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 px-4 pb-28 pt-6 focus:outline-none sm:px-6 md:pb-12 lg:px-8 lg:pt-8"
      >
        <div className="mx-auto max-w-7xl">
          {me.organizationId ? (
            <>
              {children}
              <GuideCard me={me} />
            </>
          ) : (
            <div className="max-w-xl space-y-6">
              <NoStudio email={me.email} />
              {/* The settings are not open to them, and everyone must be able to leave. */}
              <DeleteAccountSection me={me} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
