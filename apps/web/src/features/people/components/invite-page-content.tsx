'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { InvitationPreviewDto, UserRole } from '@threebugs/types';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { AuthLayout, useMe, useStartSession } from '@/features/auth';
import { api } from '@/lib/api';

/** Where the link in the invitation email leads. */
export function InvitePageContent({ token }: { token: string }) {
  const invitation = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => api.invitations.preview(token),
    staleTime: Infinity,
  });
  const me = useMe();

  if (invitation.isPending || me.isPending) {
    return (
      <AuthLayout title="Your invite" subtitle="One moment…">
        <p role="status" className="font-mono text-sm text-text-muted">Loading…</p>
      </AuthLayout>
    );
  }
  if (!invitation.data) {
    return (
      <AuthLayout title="This invite does not work" subtitle="Ask the person who invited you to send a new one.">
        <ErrorMessage error={invitation.error} onRetry={() => invitation.refetch()} />
      </AuthLayout>
    );
  }

  const { organizationName, email, role } = invitation.data;
  return (
    <AuthLayout
      title={`Join ${organizationName}`}
      subtitle={
        role === UserRole.CLIENT ? 'Follow the progress of your project.' : 'Work on projects together with the team.'
      }
    >
      <AcceptForm token={token} invitation={invitation.data} isLoggedIn={me.data?.email === email} />
    </AuthLayout>
  );
}

interface AcceptFormProps {
  token: string;
  invitation: InvitationPreviewDto;
  /** Logged in as the invited person. Anyone else has to identify first. */
  isLoggedIn: boolean;
}

function AcceptForm({ token, invitation: { email, hasAccount }, isLoggedIn }: AcceptFormProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const accept = useMutation({
    mutationFn: async () => {
      if (!isLoggedIn && !hasAccount) return api.invitations.accept({ token, name, password });
      if (!isLoggedIn) await api.auth.login({ email, password });
      return api.invitations.join(token);
    },
    onSuccess: useStartSession(),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    accept.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ErrorMessage error={accept.error} />
      <Field label="Email">
        <input type="email" readOnly autoComplete="username" value={email} className={inputStyles} />
      </Field>
      {!isLoggedIn && !hasAccount && (
        <Field label="Full name">
          <input
            required
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputStyles}
          />
        </Field>
      )}
      {!isLoggedIn && (
        <Field label={hasAccount ? 'Password' : 'Choose a password (at least 8 characters)'}>
          <input
            type="password"
            required
            minLength={hasAccount ? undefined : 8}
            autoComplete={hasAccount ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputStyles}
          />
        </Field>
      )}
      <Button type="submit" disabled={accept.isPending} className="w-full">
        {accept.isPending ? 'Joining…' : !isLoggedIn && hasAccount ? 'Sign in and join' : 'Join'}
      </Button>
      {!isLoggedIn && hasAccount && (
        <p className="text-sm text-text-muted">
          Do you sign in with Google or GitHub?{' '}
          <Link href="/login" className="font-medium text-brand-orange hover:underline">
            Sign in first
          </Link>
          , then open the link in your email again.
        </p>
      )}
    </form>
  );
}
