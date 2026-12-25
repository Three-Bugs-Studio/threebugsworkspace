'use client';

import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CHAT_KEY } from '@/features/chat/hooks/use-chat';
import { api } from '@/lib/api';
import { connectLive } from '@/lib/live';

const NOTIFICATIONS_KEY = ['notifications'];

/** Your notifications, newest first. Reloads when a new one arrives. */
export function useNotifications() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const reload = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    return connectLive((socket) => {
      const reloadChat = () => queryClient.invalidateQueries({ queryKey: CHAT_KEY });
      socket.on('ready', () => {
        reload();
        reloadChat();
      });
      socket.on('chat', reloadChat);
      socket.on('notification', () => {
        reload();
        // An open ticket or idea may be what it is about.
        queryClient.invalidateQueries({ queryKey: ['tickets'] });
        queryClient.invalidateQueries({ queryKey: ['ideas'] });
      });
    });
  }, [queryClient]);

  return useInfiniteQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: ({ pageParam }) => api.notifications.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor,
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.notifications.markRead,
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
}
