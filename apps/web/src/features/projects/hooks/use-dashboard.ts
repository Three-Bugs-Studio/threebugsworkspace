import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const useDashboard = () =>
  useQuery({
    queryKey: ['projects', 'dashboard'],
    queryFn: api.dashboard,
    // Someone who comes back from answering a task must not see it waiting still.
    refetchOnMount: 'always',
  });
