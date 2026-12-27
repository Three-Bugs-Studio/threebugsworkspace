'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UpdateMemberInput } from '@threebugs/types';
import { api } from '@/lib/api';

export function useMembers() {
  return useQuery({ queryKey: ['people', 'members'], queryFn: api.members.list });
}

export function useInvitations() {
  return useQuery({ queryKey: ['people', 'invitations'], queryFn: api.invitations.list });
}

function usePeopleMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['people'] }),
  });
}

export function useInvite() {
  return usePeopleMutation(api.invitations.create);
}

export function useRevokeInvitation() {
  return usePeopleMutation(api.invitations.revoke);
}

export function useUpdateMember(memberId: string) {
  return usePeopleMutation((data: UpdateMemberInput) => api.members.update(memberId, data));
}

export function useRemoveTwoFactor() {
  return usePeopleMutation(api.members.removeTwoFactor);
}

export function useRemoveMember() {
  return usePeopleMutation(api.members.remove);
}
