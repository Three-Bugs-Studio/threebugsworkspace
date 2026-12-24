'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useLogin } from '../hooks/use-auth';
import { OAuthButtons } from './oauth-buttons';

export const LoginForm: React.FC = () => {
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password });
  };

  return (
    <div className="space-y-5">
      <OAuthButtons />

      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={login.error} />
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
        <Field label="Password">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputStyles}
          />
        </Field>
        <Button type="submit" disabled={login.isPending} className="w-full">
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
        <p className="text-center text-sm">
          <Link href="/forgot-password" className="font-medium text-brand-orange hover:underline">
            Forgot your password?
          </Link>
        </p>
      </form>

      <p className="text-center text-sm text-text-muted">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="font-medium text-brand-orange hover:underline">
          Create account
        </Link>
      </p>
    </div>
  );
};
