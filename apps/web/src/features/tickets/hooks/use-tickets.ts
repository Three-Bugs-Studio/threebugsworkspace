'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreateTicketInput, TicketFilter, UpdateTicketInput } from '@threebugs/types';
import { api } from '@/lib/api';

const KEY = ['tickets'];

export const useTickets = (filter: TicketFilter) =>
  useQuery({ queryKey: [...KEY, filter], queryFn: () => api.tickets.list(filter), placeholderData: keepPreviousData });

export const useTicket = (id: string) => useQuery({ queryKey: [...KEY, id], queryFn: () => api.tickets.get(id) });

/** Everyone a ticket can be assigned to. */
export const useTeam = (isEnabled: boolean) =>
  useQuery({ queryKey: ['team'], queryFn: api.organization.team, enabled: isEnabled });

function useTicketMutation<T, R>(mutationFn: (data: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

/** The ticket is kept when only its picture fails, so the answer tells what happened. */
export const useCreateTicket = () =>
  useTicketMutation(async ({ picture, ...data }: CreateTicketInput & { picture?: Blob }) => {
    const { id } = await api.tickets.create(data);
    const pictureError =
      picture &&
      (await api.tickets.addScreenshot(id, picture).then(
        () => undefined,
        (error: Error) => error,
      ));
    return { id, pictureError };
  });

export const useUpdateTicket = (id: string) =>
  useTicketMutation((data: UpdateTicketInput) => api.tickets.update(id, data));

export const useReply = (id: string) => useTicketMutation((body: string) => api.tickets.reply(id, body));
