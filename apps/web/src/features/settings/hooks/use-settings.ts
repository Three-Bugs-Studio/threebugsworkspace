import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OrganizationSettingsDto, ProfileDto, UpdateProfileInput } from '@threebugs/types';
import { toast } from '@threebugs/ui';
import { api } from '@/lib/api';

/** Shows the change at once, saves it, then loads what the server really stored. */
function useProfileMutation<T>(save: (data: T) => Promise<unknown>, apply: (me: ProfileDto, data: T) => ProfileDto) {
  const queryClient = useQueryClient();
  return useMutation({
    // One after the other, so that quick clicks are saved in the order they were made.
    scope: { id: 'settings' },
    mutationFn: save,
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: ['me'] });
      queryClient.setQueryData<ProfileDto>(['me'], (me) => me && apply(me, data));
    },
    onSuccess: () => toast('Saved'),
    onSettled: () => {
      // An answer from before the last click would undo it on the screen.
      if (queryClient.isMutating({ predicate: ({ options }) => options.scope?.id === 'settings' }) === 1) {
        return queryClient.invalidateQueries({ queryKey: ['me'] });
      }
    },
  });
}

export const useUpdateProfile = () =>
  useProfileMutation<UpdateProfileInput>(api.auth.updateMe, (me, data) => ({ ...me, ...data }));

export const useUpdateOrganization = () =>
  useProfileMutation<Partial<OrganizationSettingsDto>>(api.organization.updateSettings, (me, data) => ({
    ...me,
    organization: me.organization && { ...me.organization, ...data },
  }));

export const useStudioContents = () => useQuery({ queryKey: ['studio-contents'], queryFn: api.studio.contents });

/** A full page load after each of these drops everything that was in memory. */
export const useDeleteAccount = () =>
  useMutation({ mutationFn: api.auth.deleteMe, onSuccess: () => window.location.assign('/') });

export const useDeleteStudio = () =>
  useMutation({ mutationFn: api.studio.delete, onSuccess: () => window.location.assign('/dashboard') });

export const useChangeEmail = () => useMutation({ mutationFn: api.auth.changeEmail });
