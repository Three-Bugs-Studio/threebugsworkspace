'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { UserPresence } from '@threebugs/types';
import { api, apiUrl } from '@/lib/api';
import { tasksKey } from './use-tasks';

/** Reloads the tasks whenever someone changes them, and tells who else has the board open. */
export function useKanbanSocket(projectId: string) {
  const queryClient = useQueryClient();
  const [onlineUsers, setOnlineUsers] = useState<UserPresence[]>([]);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    const reload = () => queryClient.invalidateQueries({ queryKey: tasksKey(projectId) });
    const socket = io(`${apiUrl}/kanban`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
    let isClosed = false;
    let hasRetried = false;

    socket.on('connect', () => {
      socket.emit('join_project', { projectId });
      // Changes made while the connection was down were not announced.
      reload();
    });

    socket.on('presence:users', (users: UserPresence[]) => {
      hasRetried = false;
      setIsLive(true);
      // One person can have the board open in several tabs.
      setOnlineUsers([...new Map(users.map((user) => [user.userId, user])).values()]);
    });

    socket.on('disconnect', (reason) => {
      setIsLive(false);
      // The server refuses an expired access cookie. Loading the profile renews it, then one more try.
      if (reason === 'io server disconnect' && !hasRetried) {
        hasRetried = true;
        api.auth.me().then(
          () => !isClosed && socket.connect(),
          () => undefined,
        );
      }
    });

    for (const event of ['task:created', 'task:updated', 'task:moved', 'task:deleted']) {
      socket.on(event, reload);
    }

    return () => {
      isClosed = true;
      socket.disconnect();
    };
  }, [projectId, queryClient]);

  return { isLive, onlineUsers };
}
