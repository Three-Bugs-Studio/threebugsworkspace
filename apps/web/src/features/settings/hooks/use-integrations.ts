import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const useSlack = () => useQuery({ queryKey: ['slack'], queryFn: api.slack.get });
export const useSso = () => useQuery({ queryKey: ['sso'], queryFn: api.sso.get });

function useSettingsMutation<T>(key: string, mutationFn: (data: T) => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }) });
}

export const useSaveSlack = () => useSettingsMutation('slack', (secretUrl?: string) => api.slack.save(secretUrl));
export const useDeleteSlack = () => useSettingsMutation('slack', () => api.slack.delete());
export const useSaveSso = () => useSettingsMutation('sso', api.sso.save);
export const useDeleteSso = () => useSettingsMutation('sso', () => api.sso.delete());
