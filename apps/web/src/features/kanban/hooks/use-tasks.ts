'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AnswerApprovalInput,
  LabelDto,
  MoveTaskInput,
  RecurringTaskInput,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput,
} from '@threebugs/types';
import { api } from '@/lib/api';

/** Comments, history and people are below this key, so they reload together with the tasks. */
export const tasksKey = (projectId: string) => ['tasks', projectId];

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** Dates like 2026-01-31, or empty. */
  startDate: string;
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
  return useTaskMutation(projectId, ({ startDate, dueDate, assigneeId, ...values }: TaskFormValues) =>
    api.tasks.create(projectId, {
      ...values,
      startDate: startDate || undefined,
      dueDate: dueDate || undefined,
      assigneeId: assigneeId || undefined,
    }),
  );
}

export function useUpdateTask(projectId: string, id: string) {
  return useTaskMutation(projectId, ({ startDate, dueDate, assigneeId, ...values }: Partial<TaskFormValues>) =>
    // An empty field clears the value, a missing one leaves it alone.
    api.tasks.update(projectId, id, {
      ...values,
      startDate: startDate === '' ? null : startDate,
      dueDate: dueDate === '' ? null : dueDate,
      assigneeId: assigneeId === '' ? null : assigneeId,
    }),
  );
}

/** For the timeline, where any task can be dragged. */
export function useRescheduleTask(projectId: string) {
  return useTaskMutation(
    projectId,
    ({ id, ...dates }: { id: string } & Pick<UpdateTaskInput, 'startDate' | 'dueDate'>) =>
      api.tasks.update(projectId, id, dates),
  );
}

export function useAddDependency(projectId: string, id: string) {
  return useTaskMutation(projectId, (dependsOnTaskId: string) => api.dependencies.add(projectId, id, dependsOnTaskId));
}

export function useRemoveDependency(projectId: string, id: string) {
  return useTaskMutation(projectId, (dependsOnTaskId: string) =>
    api.dependencies.remove(projectId, id, dependsOnTaskId),
  );
}

export function useRequestApproval(projectId: string, id: string) {
  return useTaskMutation<void>(projectId, () => api.approvals.request(projectId, id));
}

export function useWithdrawApproval(projectId: string, id: string) {
  return useTaskMutation<void>(projectId, () => api.approvals.withdraw(projectId, id));
}

export function useAnswerApproval(projectId: string, id: string) {
  return useTaskMutation(projectId, (data: AnswerApprovalInput) => api.approvals.answer(projectId, id, data));
}

const recurringKey = (projectId: string) => [...tasksKey(projectId), 'recurring'];

export function useRecurringTasks(projectId: string) {
  return useQuery({ queryKey: recurringKey(projectId), queryFn: () => api.recurringTasks.list(projectId) });
}

export function useCreateRecurringTask(projectId: string) {
  return useTaskMutation(projectId, (data: RecurringTaskInput) => api.recurringTasks.create(projectId, data));
}

export function useSetRecurringActive(projectId: string) {
  return useTaskMutation(projectId, ({ id, isActive }: { id: string; isActive: boolean }) =>
    api.recurringTasks.setActive(projectId, id, isActive),
  );
}

export function useDeleteRecurringTask(projectId: string) {
  return useTaskMutation(projectId, (id: string) => api.recurringTasks.delete(projectId, id));
}

export function useMoveTask(projectId: string) {
  return useTaskMutation(projectId, ({ id, ...target }: MoveTaskInput & { id: string }) =>
    api.tasks.move(projectId, id, target),
  );
}

export function useDeleteTask(projectId: string) {
  return useTaskMutation(projectId, (id: string) => api.tasks.delete(projectId, id));
}
