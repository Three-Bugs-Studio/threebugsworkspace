import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ConnectionInput, ConnectionProvider } from '@threebugs/types';
import { api } from '@/lib/api';

export const useConnections = (projectId: string) =>
  useQuery({ queryKey: ['connections', projectId], queryFn: () => api.connections.list(projectId) });

function useConnectionMutation<T, R>(projectId: string, mutationFn: (data: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['connections', projectId] }),
  });
}

export const useSaveConnection = (projectId: string, provider: ConnectionProvider) =>
  useConnectionMutation(projectId, (data: ConnectionInput) => api.connections.save(projectId, provider, data));

export const useDeleteConnection = (projectId: string, provider: ConnectionProvider) =>
  useConnectionMutation(projectId, () => api.connections.delete(projectId, provider));
