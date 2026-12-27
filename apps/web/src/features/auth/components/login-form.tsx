'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PasswordInput } from '@/components/password-input';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useLogin } from '../hooks/use-auth';
import { LoginCodeForm } from './login-code-form';
import { OAuthButtons } from './oauth-buttons';

export const LoginForm: React.FC = () => {
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (login.data && 'twoFactorRequired' in login.data) return <LoginCodeForm />;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password });
  };

  return (
    <div className="space-y-6">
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
          <PasswordInput
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <p className="text-right text-sm">
          <Link href="/forgot-password" className="inline-block py-2 font-medium text-brand-orange hover:underline">
            Forgot your password?
          </Link>
        </p>
        <Button type="submit" isLoading={login.isPending} className="w-full">
          Sign in
        </Button>
      </form>

      <OAuthButtons />

      <p className="text-center text-sm text-text-muted">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="inline-block py-2 font-medium text-brand-orange hover:underline">
          Create account
        </Link>
      </p>
    </div>
  );
};
