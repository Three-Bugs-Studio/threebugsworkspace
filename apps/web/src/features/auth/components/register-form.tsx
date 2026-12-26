'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PasswordInput } from '@/components/password-input';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useRegister } from '../hooks/use-auth';
import { OAuthButtons } from './oauth-buttons';

export const RegisterForm: React.FC = () => {
  const register = useRegister();
  const [name, setName] = useState('');
  const [studioName, setStudioName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    register.mutate({ name, email, password, studioName });
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={register.error} />
        <Field label="Full name">
          <input
            required
            maxLength={100}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputStyles}
          />
        </Field>
        <Field label="Studio name (optional)" hint="Your clients see it. You can change it later.">
          <input
            maxLength={120}
            autoComplete="organization"
            value={studioName}
            onChange={(e) => setStudioName(e.target.value)}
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
        <Field label="Password" hint="At least 8 characters.">
          <PasswordInput
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" isLoading={register.isPending} className="w-full">
          Create account
        </Button>
      </form>

      <OAuthButtons />

      <p className="text-center text-xs text-text-muted">
        By creating an account, also with Google or GitHub, you agree to the{' '}
        <Link href="/terms" className="underline hover:text-text-light">
          terms
        </Link>{' '}
        and the{' '}
        <Link href="/privacy" className="underline hover:text-text-light">
          privacy page
        </Link>
        .
      </p>

      <p className="text-center text-sm text-text-muted">
        Already have an account?{' '}
        <Link href="/login" className="inline-block py-2 font-medium text-brand-orange hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
};
