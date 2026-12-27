'use client';

import React from 'react';
import { ProfileDto } from '@threebugs/types';
import { Button, ErrorMessage } from '@threebugs/ui';
import { TwoFactorSetup, useLogout } from '@/features/auth';

/** What people see whose studio demands two-factor login, until they have it. */
export function NeedsTwoFactor({ me, onDone }: { me: ProfileDto; onDone: () => void }) {
  const logout = useLogout();

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-16">
      <section className="space-y-4 rounded-2xl border border-line bg-bg-card p-4 sm:p-6">
        <h1 className="text-xl font-semibold">Turn on two-factor login</h1>
        <p className="text-text-muted">
          {me.organization?.name ?? 'Your studio'} asks everyone on the team for it. After your password, you enter a
          code from your phone. So a stolen password alone opens nothing.
        </p>
        <TwoFactorSetup me={me} onDone={onDone} />
      </section>
      <ErrorMessage error={logout.error} />
      <Button type="button" variant="ghost" isLoading={logout.isPending} onClick={() => logout.mutate()}>
        Log out
      </Button>
    </main>
  );
}
