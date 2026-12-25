'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChatRoomKind } from '@threebugs/types';
import { api } from '@/lib/api';

/** The live connection of the notifications also reloads this key. */
export const CHAT_KEY = ['chat'];

export const useChatRooms = (isEnabled: boolean) =>
  useQuery({
    queryKey: [...CHAT_KEY, 'rooms'],
    queryFn: api.chat.rooms,
    enabled: isEnabled,
    // Nobody announces that they come or go.
    refetchInterval: 30_000,
  });

/** Newest first. */
export const useChatMessages = (kind: ChatRoomKind, id: string) =>
  useInfiniteQuery({
    queryKey: [...CHAT_KEY, kind, id],
    queryFn: ({ pageParam }) => api.chat.messages(kind, id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor,
  });

function useChatMutation<T>(mutationFn: (data: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: CHAT_KEY }) });
}

export const useSendMessage = (kind: ChatRoomKind, id: string) =>
  useChatMutation((body: string) => api.chat.send(kind, id, body));

export const useMarkRoomRead = (kind: ChatRoomKind, id: string) =>
  useChatMutation(() => api.chat.markRead(kind, id));
