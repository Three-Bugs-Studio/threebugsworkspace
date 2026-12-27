'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useStartSession } from './use-auth';

/** The second step of the login. */
export const useEnterCode = () => useMutation({ mutationFn: api.auth.enterCode, onSuccess: useStartSession() });

export const useStartTwoFactor = () => useMutation({ mutationFn: api.auth.startTwoFactor });

/** The profile is not loaded again here: that would take the recovery codes off the screen. */
export const useTurnOnTwoFactor = () => useMutation({ mutationFn: api.auth.turnOnTwoFactor });

export function useTurnOffTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.auth.turnOffTwoFactor,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });
}
