import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createFormats } from '@threebugs/utils';
import { api } from '@/lib/api';

/** Dates and money the way the studio wants them, in the time zone of the user. */
export function useFormats() {
  // Only reads what is already loaded: the public homepage has no user to ask for.
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.auth.me, enabled: false });
  const { locale, currency, timezone } = me?.organization ?? {};
  const timeZone = me?.timezone ?? timezone ?? undefined;
  return useMemo(() => createFormats({ locale, currency, timeZone }), [locale, currency, timeZone]);
}
