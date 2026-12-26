import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const KEY = ['policies'];

/** The rules of the studio, for owners. */
export const usePolicies = () => useQuery({ queryKey: KEY, queryFn: api.studio.policies });

export function useSavePolicies() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.studio.savePolicies,
    onSuccess: (policies) => queryClient.setQueryData(KEY, policies),
  });
}
