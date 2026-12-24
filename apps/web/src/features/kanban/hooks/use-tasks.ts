'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LabelDto, MoveTaskInput, TaskPriority, TaskStatus } from '@threebugs/types';
import { api } from '@/lib/api';

/** Comments, history and people are below this key, so they reload together with the tasks. */
export const tasksKey = (projectId: string) => ['tasks', projectId];

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** A date like 2026-01-31, or empty. */
  dueDate: string;
  /** Empty when nobody is assigned. */
  assigneeId: string;
  isInternal: boolean;
  labelIds: string[];
}

export function useTasks(projectId: string) {
  return useQuery({ queryKey: [...tasksKey(projectId), 'list'], queryFn: () => api.tasks.list(projectId) });
}

export function useProjectPeople(projectId: string) {
  return useQuery({
    queryKey: [...tasksKey(projectId), 'people'],
    queryFn: () => api.tasks.people(projectId),
    staleTime: 60 * 1000,
  });
}

export function useTaskComments(projectId: string, taskId: string) {
  return useQuery({
    queryKey: [...tasksKey(projectId), taskId, 'comments'],
    queryFn: () => api.comments.list(projectId, taskId),
  });
}

export function useTaskActivity(projectId: string, taskId: string) {
  return useQuery({
    queryKey: [...tasksKey(projectId), taskId, 'activity'],
    queryFn: () => api.tasks.activity(projectId, taskId),
  });
}

/** Updates the comment when an id is given, otherwise adds one. */
export function useSaveComment(projectId: string, taskId: string, id?: string) {
  return useTaskMutation(projectId, (body: string) =>
    id ? api.comments.update(projectId, taskId, id, body) : api.comments.create(projectId, taskId, body),
  );
}

export function useDeleteComment(projectId: string, taskId: string) {
  return useTaskMutation(projectId, (id: string) => api.comments.delete(projectId, taskId, id));
}

const LABELS_KEY = ['labels'];

/** Clients cannot load the labels, only see them on tasks. */
export function useLabels(enabled: boolean) {
  return useQuery({ queryKey: LABELS_KEY, queryFn: api.labels.list, enabled });
}

function useLabelMutation<T>(projectId: string, mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: LABELS_KEY });
      queryClient.invalidateQueries({ queryKey: tasksKey(projectId) });
    },
  });
}

export function useCreateLabel(projectId: string) {
  return useLabelMutation(projectId, (data: Omit<LabelDto, 'id'>) => api.labels.create(data));
}

export function useDeleteLabel(projectId: string) {
  return useLabelMutation(projectId, api.labels.delete);
}

function useTaskMutation<T>(projectId: string, mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: tasksKey(projectId) }),
  });
}

export function useCreateTask(projectId: string) {
  return useTaskMutation(projectId, ({ dueDate, assigneeId, ...values }: TaskFormValues) =>
    api.tasks.create(projectId, {
      ...values,
      dueDate: dueDate || undefined,
      assigneeId: assigneeId || undefined,
    }),
  );
}

export function useUpdateTask(projectId: string, id: string) {
  return useTaskMutation(projectId, ({ dueDate, assigneeId, ...values }: Partial<TaskFormValues>) =>
    // An empty field clears the value, a missing one leaves it alone.
    api.tasks.update(projectId, id, {
      ...values,
      dueDate: dueDate === '' ? null : dueDate,
      assigneeId: assigneeId === '' ? null : assigneeId,
    }),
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
