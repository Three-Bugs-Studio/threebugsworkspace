'use client';

import React, { useRef } from 'react';
import type { Route } from 'next';
import Link from 'next/link';
import { BellIcon } from '@phosphor-icons/react/ssr';
import { NotificationDto, NotificationType } from '@threebugs/types';
import { Button, buttonStyles, cn, ErrorMessage, listMotion } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { useMarkRead, useNotifications } from '../hooks/use-notifications';

const ACTIONS: Record<NotificationType, string> = {
  [NotificationType.ASSIGNED]: 'assigned you to',
  [NotificationType.COMMENTED]: 'commented on',
  [NotificationType.MENTIONED]: 'mentioned you in',
  [NotificationType.TICKET_OPENED]: 'opened the ticket',
  [NotificationType.TICKET_UPDATED]: 'updated the ticket',
  [NotificationType.IDEA_UPDATED]: 'updated the idea',
  [NotificationType.APPROVAL_REQUESTED]: 'asks you to approve',
  [NotificationType.APPROVAL_GIVEN]: 'approved',
  [NotificationType.CHANGES_REQUESTED]: 'asked for changes to',
};

const PANEL_ID = 'notifications';
// The browser closes a popover on Escape or a click outside. The installed React types do not know it yet.
const popover = { popover: 'auto' } as object;
const popoverButton = { popoverTarget: PANEL_ID } as object;

export function NotificationBell() {
  const formats = useFormats();
  const { data, error, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useNotifications();
  const markRead = useMarkRead();
  const panel = useRef<HTMLDivElement>(null);
  const unread = data?.pages[0].unread ?? 0;
  const notifications = data?.pages.flatMap((page) => page.data) ?? [];

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };
  const handleScroll = ({ currentTarget: list }: React.UIEvent<HTMLElement>) => {
    if (list.scrollHeight - list.scrollTop - list.clientHeight < 100) loadMore();
  };
  const handleOpen = (notification: NotificationDto) => {
    if (!notification.readAt) markRead.mutate(notification.id);
    panel.current?.hidePopover();
  };

  return (
    <>
      <button
        type="button"
        {...popoverButton}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className={cn(buttonStyles('ghost', 'sm'), 'relative w-11 px-0')}
      >
        <BellIcon weight="duotone" aria-hidden className="h-6 w-6" />
        {unread > 0 && (
          // A new number pops in again.
          <span
            key={unread}
            className="badge-pop absolute right-0 top-0 rounded-full bg-brand-orange px-1.5 text-xs text-black"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      <div
        ref={panel}
        id={PANEL_ID}
        {...popover}
        role="region"
        aria-label="Notifications"
        onScroll={handleScroll}
        className="dropdown inset-x-2 bottom-auto top-16 m-0 max-h-[75vh] w-auto overflow-y-auto rounded-xl border border-line bg-bg-card p-4 text-text-light shadow-2xl md:left-[calc(var(--sidebar)+0.5rem)] md:right-auto md:top-3 md:w-96"
      >
        <h2 className="mb-3 font-semibold">Notifications</h2>
        <ErrorMessage error={error} onRetry={() => refetch()} />
        {data && notifications.length === 0 && <p className="text-sm text-text-muted">Nothing here yet.</p>}
        <ul ref={listMotion} className="divide-y divide-line">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <Link
                href={notification.path as Route}
                onClick={() => handleOpen(notification)}
                className={cn(
                  'block rounded-r-md border-l-2 border-brand-orange px-3 py-3 text-sm hover:bg-white/5',
                  notification.readAt && 'border-transparent text-text-muted',
                )}
              >
                {!notification.readAt && <span className="sr-only">Unread: </span>}
                <span className="font-medium">{notification.actor.name}</span> {ACTIONS[notification.type]}{' '}
                <span className="break-words font-medium">{notification.title}</span>
                <span className="mt-1 block text-xs text-text-muted">{formats.dateTime(notification.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {hasNextPage && (
          <Button type="button" variant="ghost" size="sm" disabled={isFetchingNextPage} onClick={loadMore}>
            Show more
          </Button>
        )}
      </div>
    </>
  );
}
