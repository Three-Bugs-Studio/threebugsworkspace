'use client';

import React, { useState } from 'react';
import { ProfileDto } from '@threebugs/types';
import { PasswordInput } from '@/components/password-input';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useChangeEmail } from '../hooks/use-settings';
import { Section } from './section';

export function EmailSection({ me }: { me: ProfileDto }) {
  const change = useChangeEmail();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    change.mutate(
      { email, ...(me.hasPassword && { password }) },
      {
        onSuccess: () => {
          setEmail('');
          setPassword('');
        },
      },
    );
  };

  return (
    <Section title="Email address">
      <p className="break-words text-sm text-text-muted">You sign in with {me.email}.</p>
      <ErrorMessage error={change.error} />
      {change.isSuccess && (
        <p role="status" className="break-words text-sm">
          Open the link we sent to {change.variables.email}. Your address changes after that.
        </p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="New email">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputStyles}
          />
        </Field>
        {me.hasPassword && (
          <Field label="Your password">
            <PasswordInput
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
        )}
        <Button type="submit" size="sm" disabled={change.isPending}>
          {change.isPending ? 'Sending…' : 'Send confirmation link'}
        </Button>
      </form>
    </Section>
  );
}
