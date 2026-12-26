'use client';

import React from 'react';
import { Button, confirm, ErrorMessage } from '@threebugs/ui';
import { useLogout } from '@/features/auth';
import { Section } from './section';

export function SessionsSection() {
  const logout = useLogout(true);

  const handleLogout = async () => {
    if (
      await confirm({
        title: 'Log out everywhere?',
        text: 'This device is logged out too.',
        action: 'Log out everywhere',
      })
    ) {
      logout.mutate();
    }
  };

  return (
    <Section title="Your devices">
      <p className="text-sm text-text-muted">
        The normal logout ends only the session you are in. Lost a phone or used a shared computer? End all of them.
      </p>
      <ErrorMessage error={logout.error} />
      <Button type="button" variant="danger" data-leaves-page isLoading={logout.isPending} onClick={handleLogout}>
        Log out everywhere
      </Button>
    </Section>
  );
}
