'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { api } from '@/lib/api';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const send = useMutation({ mutationFn: api.auth.forgotPassword });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    send.mutate(email);
  };

  return (
    <div className="space-y-6">
      {send.isSuccess ? (
        <p role="status" className="text-sm">
          If there is an account for {send.variables}, a link is on its way. It works for one hour.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorMessage error={send.error} />
          <Field label="Email">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputStyles}
            />
          </Field>
          <Button type="submit" disabled={send.isPending} className="w-full">
            {send.isPending ? 'Sending…' : 'Send me a link'}
          </Button>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-brand-orange hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
