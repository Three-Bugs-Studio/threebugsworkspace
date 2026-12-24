'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ProjectSchemaInput } from '../schemas/project.schema';

export function useProjects(params?: { page?: number; limit?: number; search?: string }) {
  return useQuery({
    queryKey: ['projects', params],
    queryFn: () => api.projects.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useProjectDetail(id: string) {
  return useQuery({
    queryKey: ['projects', id],
    queryFn: () => api.projects.getById(id),
  });
}

/** Updates the project when an id is given, otherwise creates one. */
export function useSaveProject(id?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ProjectSchemaInput) =>
      id ? api.projects.update(id, data) : api.projects.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  });
}
