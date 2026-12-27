'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Extra, PLANS, UserRole } from '@threebugs/types';
import { api } from '@/lib/api';

export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: api.auth.me, staleTime: 5 * 60 * 1000 });
}

/** Clients may look at projects and tasks but not change them. The API enforces this too. */
export function useCanEdit() {
  const { data: me } = useMe();
  return Boolean(me && me.role !== UserRole.CLIENT);
}

/** Owners and admins invite people and choose what clients see. */
export function useCanManagePeople() {
  const { data: me } = useMe();
  return me?.role === UserRole.OWNER || me?.role === UserRole.ADMIN;
}

/** Only owners read the audit log. */
export function useIsOwner() {
  const { data: me } = useMe();
  return me?.role === UserRole.OWNER;
}

/** Whether the plan of the studio includes an extra. The API checks it again. */
export function useHasExtra(extra: Extra) {
  const { data: me } = useMe();
  // During an update the old API can still answer. It sends no plan and has no limits.
  return Boolean(me && (!me.plan || PLANS[me.plan].extras.includes(extra)));
}

export function useStartSession() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return () => {
    // Nothing of the last user may stay. The app frame loads the new profile.
    queryClient.removeQueries();
    router.push('/dashboard');
  };
}

export function useLogin() {
  const startSession = useStartSession();
  return useMutation({
    mutationFn: api.auth.login,
    // Without a session yet, the form asks for the code.
    onSuccess: (answer) => 'user' in answer && startSession(),
  });
}

export function useRegister() {
  return useMutation({ mutationFn: api.auth.register, onSuccess: useStartSession() });
}

/** For people who are in no studio, such as after a studio removed them. */
export function useStartStudio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.auth.startStudio,
    // The person stays on this page, so everything on it has to load again.
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useLogout(isEverywhere = false) {
  return useMutation<unknown>({
    mutationFn: isEverywhere ? api.auth.logoutEverywhere : api.auth.logout,
    // A full page load drops everything the last user had in memory.
    onSuccess: () => window.location.assign('/login'),
  });
}
