'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useRegister } from '../hooks/use-auth';
import { OAuthButtons } from './oauth-buttons';

export const RegisterForm: React.FC = () => {
  const register = useRegister();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    register.mutate({ name, email, password });
  };

  return (
    <div className="space-y-5">
      <OAuthButtons />

      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={register.error} />
        <Field label="Full name">
          <input
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputStyles}
          />
        </Field>
        <Field label="Email">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className={inputStyles}
          />
        </Field>
        <Field label="Password (at least 8 characters)">
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputStyles}
          />
        </Field>
        <Button type="submit" disabled={register.isPending} className="w-full">
          {register.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <p className="text-center text-sm text-text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand-orange hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
};
