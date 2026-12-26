'use client';

import React, { useEffect, useState } from 'react';
import { ThemeProvider } from 'next-themes';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@threebugs/sdk';
import { ConfirmHost, Toaster } from '@threebugs/ui';
import { startMonitoring } from '@/lib/monitoring';

function createQueryClient() {
  // When any call finds the session ended, check the profile again: the app frame then opens the login page.
  const onError = (error: Error, queryKey?: readonly unknown[]) => {
    if (error instanceof ApiError && error.status === 401 && queryKey?.[0] !== 'me') {
      client.invalidateQueries({ queryKey: ['me'] });
    }
  };

  const client = new QueryClient({
    queryCache: new QueryCache({ onError: (error, query) => onError(error, query.queryKey) }),
    mutationCache: new MutationCache({ onError: (error) => onError(error) }),
    defaultOptions: {
      queries: {
        // Asking again does not change a "not found" or "not allowed".
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
  return client;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  useEffect(startMonitoring, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="dark">
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      <ConfirmHost />
      <Toaster />
    </ThemeProvider>
  );
}
