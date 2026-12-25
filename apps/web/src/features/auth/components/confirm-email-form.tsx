'use client';

import React from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, buttonStyles, ErrorMessage } from '@threebugs/ui';
import { api } from '@/lib/api';

/** Asks for a click, because mail programs open links by themselves to scan them. */
export function ConfirmEmailForm({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api.auth.confirmEmail(token),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });

  if (confirm.data) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm">
          Done. From now on, sign in with {confirm.data.user.email}.
        </p>
        <Link href="/dashboard" className={buttonStyles()}>
          Open the app
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ErrorMessage error={confirm.error} />
      <Button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate()} className="w-full">
        {confirm.isPending ? 'Saving…' : 'Use this address'}
      </Button>
    </div>
  );
}
