'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoveTaskInput, TaskPriority, TaskStatus } from '@threebugs/types';
import { api } from '@/lib/api';

export const tasksKey = (projectId: string) => ['tasks', projectId];

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** A date like 2026-01-31, or empty. */
  dueDate: string;
}

export function useTasks(projectId: string) {
  return useQuery({ queryKey: tasksKey(projectId), queryFn: () => api.tasks.list(projectId) });
}

function useTaskMutation<T>(projectId: string, mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: tasksKey(projectId) }),
  });
}

/** Updates the task when an id is given, otherwise creates one. */
export function useSaveTask(projectId: string, id?: string) {
  return useTaskMutation(projectId, ({ dueDate, ...values }: TaskFormValues) =>
    id
      ? api.tasks.update(projectId, id, { ...values, dueDate: dueDate || null })
      : api.tasks.create(projectId, { ...values, dueDate: dueDate || undefined }),
  );
}

export function useMoveTask(projectId: string) {
  return useTaskMutation(projectId, ({ id, ...target }: MoveTaskInput & { id: string }) =>
    api.tasks.move(projectId, id, target),
  );
}

export function useDeleteTask(projectId: string) {
  return useTaskMutation(projectId, (id: string) => api.tasks.delete(projectId, id));
}
