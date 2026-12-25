'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { ChatRoomDto } from '@threebugs/types';
import { Button, cn, ErrorMessage, Loading } from '@threebugs/ui';
import { useCanEdit } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useChatRooms } from '../hooks/use-chat';
import { Conversation } from './conversation';

export function ChatPageContent() {
  const isTeam = useCanEdit();
  const { data: rooms, error, isPending, refetch } = useChatRooms(isTeam);
  // In the address, so that Back and a reload work.
  const roomId = useSearchParams().get('room');
  const room = rooms?.find(({ id }) => id === roomId);

  if (!isTeam) {
    return <p className="text-text-muted">The chat is only for the studio. Open a ticket to write to them.</p>;
  }

  return (
    <>
      <PageHeader label="Team" title="Chat" description="Only the studio can read this. Clients cannot." />
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {isPending && <Loading />}
      {rooms && (
        <div className="grid h-[calc(100dvh-20rem)] min-h-80 overflow-hidden rounded-lg border border-line bg-bg-card md:h-[calc(100dvh-13rem)] md:grid-cols-[16rem_minmax(0,1fr)]">
          <nav
            aria-label="Chats"
            className={cn('min-h-0 space-y-4 overflow-y-auto border-line p-3 md:block md:border-r', room && 'hidden')}
          >
            <RoomList title="Projects" rooms={rooms.filter(({ kind }) => kind === 'projects')} activeId={room?.id} />
            <RoomList title="People" rooms={rooms.filter(({ kind }) => kind === 'people')} activeId={room?.id} />
          </nav>
          <section aria-label={room?.name ?? 'Chat'} className={cn('min-h-0 min-w-0 flex-col md:flex', room ? 'flex' : 'hidden')}>
            {room ? (
              <>
                <div className="flex items-center gap-3 border-b border-line p-4">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="md:hidden"
                    onClick={() => window.history.pushState(null, '', '/chat')}
                  >
                    Back
                  </Button>
                  <h2 className="min-w-0 truncate font-semibold">{room.name}</h2>
                </div>
                <Conversation key={room.id} room={room} />
              </>
            ) : (
              <p className="m-auto p-6 text-sm text-text-muted">Choose a project or a person to start.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function RoomList({ title, rooms, activeId }: { title: string; rooms: ChatRoomDto[]; activeId?: string }) {
  return (
    <div>
      <h2 className="mb-1 px-3 text-xs font-medium text-text-muted">{title}</h2>
      {rooms.length === 0 && <p className="px-3 text-sm text-text-muted">Nobody here yet.</p>}
      <ul>
        {rooms.map((room) => (
          <li key={room.id}>
            <button
              type="button"
              aria-current={room.id === activeId ? 'true' : undefined}
              onClick={() => window.history.pushState(null, '', `/chat?room=${room.id}`)}
              className={cn(
                'flex w-full items-center min-h-11 gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-white/5',
                room.id === activeId && 'bg-white/10',
              )}
            >
              {room.kind === 'people' && (
                <span
                  role="img"
                  aria-label={room.isOnline ? 'Online' : 'Offline'}
                  className={cn('h-2 w-2 shrink-0 rounded-full', room.isOnline ? 'bg-emerald-400' : 'bg-zinc-600')}
                />
              )}
              <span className="min-w-0 flex-1 truncate">{room.name}</span>
              {room.unread > 0 && (
                <span className="rounded-full bg-brand-orange px-1.5 text-xs font-semibold text-black">
                  {room.unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
