'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChatRoomDto } from '@threebugs/types';
import { Button, cn, ErrorMessage, inputStyles } from '@threebugs/ui';
import { useFormats, useMe } from '@/features/auth';
import { Markdown } from '@/features/kanban';
import { useChatMessages, useMarkRoomRead, useSendMessage } from '../hooks/use-chat';

export function Conversation({ room }: { room: ChatRoomDto }) {
  const formats = useFormats();
  const { data: me } = useMe();
  const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useChatMessages(
    room.kind,
    room.id,
  );
  const send = useSendMessage(room.kind, room.id);
  const { mutate: markRead } = useMarkRoomRead(room.kind, room.id);
  const [body, setBody] = useState('');
  const wasScrolled = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const messages = data?.pages.flatMap((page) => page.data) ?? [];
  const newestId = messages[0]?.id;

  const isMine = messages[0]?.author.id === me?.id;

  useEffect(() => {
    const box = list.current;
    if (!box || !newestId) return;
    // A new message must not pull someone away from the old ones they read.
    const isNearEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 200;
    if (isNearEnd || isMine || !wasScrolled.current) box.scrollTop = box.scrollHeight;
    wasScrolled.current = true;
  }, [newestId, isMine]);

  const showOlder = async () => {
    const box = list.current!;
    const fromEnd = box.scrollHeight - box.scrollTop;
    await fetchNextPage();
    requestAnimationFrame(() => {
      box.scrollTop = box.scrollHeight - fromEnd;
    });
  };

  useEffect(() => {
    const check = () => {
      if (room.unread > 0 && document.visibilityState === 'visible') markRead(undefined);
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [room.unread, newestId, markRead]);

  const submit = () => {
    if (!body.trim() || send.isPending) return;
    send.mutate(body, { onSuccess: () => setBody('') });
  };

  return (
    <>
      <div
        ref={list}
        role="log"
        aria-label={`Messages in ${room.name}`}
        tabIndex={0}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
      >
        <ErrorMessage error={error} onRetry={() => refetch()} />
        {isPending && <p role="status" className="font-mono text-sm text-text-muted">Loading…</p>}
        {data && messages.length === 0 && <p className="text-sm text-text-muted">No messages yet. Say hello.</p>}
        {hasNextPage && (
          <Button type="button" variant="ghost" size="sm" disabled={isFetchingNextPage} onClick={showOlder}>
            Show older messages
          </Button>
        )}
        {[...messages].reverse().map((message) => (
          <div
            key={message.id}
            className={cn('border-l-2 border-line pl-3', message.author.id === me?.id && 'border-brand-orange')}
          >
            <p className="mb-1 text-xs text-text-muted">
              <span className="font-medium text-text-light">{message.author.name}</span>{' '}
              {formats.dateTime(message.createdAt)}
            </p>
            <Markdown>{message.body}</Markdown>
          </div>
        ))}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="space-y-2 border-t border-line p-4"
      >
        <ErrorMessage error={send.error} />
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            maxLength={5000}
            value={body}
            aria-label={`Message to ${room.name}`}
            placeholder="Write a message"
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event) => {
              // Enter also confirms a word in Vietnamese or Japanese input. That must not send.
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
            className={cn(inputStyles, 'resize-none')}
          />
          <Button type="submit" disabled={send.isPending || !body.trim()}>
            Send
          </Button>
        </div>
      </form>
    </>
  );
}
