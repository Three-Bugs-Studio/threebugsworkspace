'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UserPresence } from '@threebugs/types';
import { connectLive } from '@/lib/live';
import { tasksKey } from './use-tasks';

/** Reloads the tasks whenever someone changes them, and tells who else has the board open. */
export function useKanbanSocket(projectId: string) {
  const queryClient = useQueryClient();
  const [onlineUsers, setOnlineUsers] = useState<UserPresence[]>([]);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    const reload = () => queryClient.invalidateQueries({ queryKey: tasksKey(projectId) });
    return connectLive((socket) => {
      socket.on('ready', () => {
        socket.emit('join_project', { projectId });
        // Changes made while the connection was down were not announced.
        reload();
      });
      socket.on('presence:users', (users: UserPresence[]) => {
        setIsLive(true);
        // One person can have the board open in several tabs.
        setOnlineUsers([...new Map(users.map((user) => [user.userId, user])).values()]);
      });
      socket.on('disconnect', () => setIsLive(false));
      socket.on('tasks:changed', reload);
    });
  }, [projectId, queryClient]);

  return { isLive, onlineUsers };
}
