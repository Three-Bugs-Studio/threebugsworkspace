'use client';

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { TaskDto, UserPresence, TaskStatus } from '@threebugs/types';

interface UseKanbanSocketOptions {
  projectId: string;
  user?: { id: string; name: string; email: string; avatarUrl?: string };
  onTaskCreated?: (task: TaskDto) => void;
  onTaskMoved?: (payload: { taskId: string; status: TaskStatus; position: number; updatedBy: string }) => void;
  onTaskUpdated?: (task: TaskDto) => void;
  onTaskDeleted?: (taskId: string) => void;
}

export function useKanbanSocket({
  projectId,
  user,
  onTaskCreated,
  onTaskMoved,
  onTaskUpdated,
  onTaskDeleted,
}: UseKanbanSocketOptions) {
  const [onlineUsers, setOnlineUsers] = useState<UserPresence[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!projectId) return;

    const socketUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const socket = io(`${socketUrl}/kanban`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join_project', { projectId, user });
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('presence:users', (users: UserPresence[]) => {
      setOnlineUsers(users);
    });

    socket.on('task:created', (task: TaskDto) => {
      onTaskCreated?.(task);
    });

    socket.on('task:moved', (payload: { taskId: string; status: TaskStatus; position: number; updatedBy: string }) => {
      onTaskMoved?.(payload);
    });

    socket.on('task:updated', (task: TaskDto) => {
      onTaskUpdated?.(task);
    });

    socket.on('task:deleted', (payload: { taskId: string }) => {
      onTaskDeleted?.(payload.taskId);
    });

    return () => {
      socket.emit('leave_project', { projectId });
      socket.disconnect();
    };
  }, [projectId]);

  return { isConnected, onlineUsers };
}
