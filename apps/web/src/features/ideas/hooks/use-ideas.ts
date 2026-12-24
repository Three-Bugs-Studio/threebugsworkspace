'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IdeaDto, IdeaStatus } from '@threebugs/types';
import { api } from '@/lib/api';

const KEY = ['ideas'];

export const useIdeas = (search: string) =>
  useQuery({ queryKey: [...KEY, search], queryFn: () => api.ideas.list(search), placeholderData: keepPreviousData });

function useIdeaMutation<T>(mutationFn: (data: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

export const useCreateIdea = () => useIdeaMutation(api.ideas.create);
export const useDeleteIdea = () => useIdeaMutation(api.ideas.delete);
export const useSetIdeaStatus = () =>
  useIdeaMutation(({ id, status }: { id: string; status: IdeaStatus }) => api.ideas.setStatus(id, status));
export const useToggleVote = () =>
  useIdeaMutation(({ id, hasVoted }: IdeaDto) => (hasVoted ? api.ideas.unvote(id) : api.ideas.vote(id)));
