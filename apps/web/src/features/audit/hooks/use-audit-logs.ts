'use client';

import { keepPreviousData, useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { AuditLogFilter } from '@threebugs/types';
import { api } from '@/lib/api';

export function useAuditLogs(filter: AuditLogFilter) {
  return useInfiniteQuery({
    queryKey: ['audit-logs', filter],
    queryFn: ({ pageParam }) => api.auditLogs.list(filter, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  });
}

export function useExportAuditLogs() {
  return useMutation({
    mutationFn: async (filter: AuditLogFilter) => {
      // A download cannot renew an expired session, so renew it first.
      await api.auth.me();
      window.location.assign(api.auditLogs.exportUrl(filter));
    },
  });
}
