'use client';

import React from 'react';
import { Button, ErrorMessage } from '@threebugs/ui';
import { useStartStudio } from '@/features/auth';

/** What people see who are in no studio, such as after a studio removed them. */
export function NoStudio({ email }: { email: string }) {
  const start = useStartStudio();

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-bg-card p-4 sm:p-6">
      <h1 className="text-xl font-semibold">You are not part of a studio right now</h1>
      <p className="text-text-muted">
        To join a studio, ask them to invite <span className="break-words text-text-light">{email}</span>, then open
        the link in that email. Or start your own studio. It is free.
      </p>
      <ErrorMessage error={start.error} />
      <Button type="button" isLoading={start.isPending} onClick={() => start.mutate()}>
        Start your own studio
      </Button>
    </section>
  );
}
