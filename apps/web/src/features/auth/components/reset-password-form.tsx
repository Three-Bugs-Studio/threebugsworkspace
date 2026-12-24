'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { Button, buttonStyles, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { api } from '@/lib/api';

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const reset = useMutation({ mutationFn: api.auth.resetPassword });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    reset.mutate({ token, password });
  };

  if (reset.data) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm">
          The password of {reset.data.user.email} is changed. Every device was logged out.
        </p>
        <Link href="/login" className={buttonStyles()}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ErrorMessage error={reset.error} />
      <Field label="New password (at least 8 characters)">
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputStyles}
        />
      </Field>
      <Button type="submit" disabled={reset.isPending} className="w-full">
        {reset.isPending ? 'Saving…' : 'Save password'}
      </Button>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-brand-orange hover:underline">
          Ask for a new link
        </Link>
      </p>
    </form>
  );
}
