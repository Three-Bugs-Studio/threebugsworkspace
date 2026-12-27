import React from 'react';
import { AuthLayout, LoginCodeForm, LoginForm } from '@/features/auth';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In | Three Bugs Workspace',
  description: 'Sign in to your Three Bugs Workspace account to manage projects, tasks, and team collaboration.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; step?: string }> }) {
  const { error, step } = await searchParams;
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to open your projects."
    >
      {error === 'sso' && (
        <p role="alert" className="mb-6 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          The company login did not work. Open the login link of your studio again. If it still fails, ask an owner of
          the studio: your email address may belong to another studio, or your group may have no access.
        </p>
      )}
      {/* Google and GitHub come back here when a code must follow. */}
      {step === 'code' ? <LoginCodeForm /> : <LoginForm />}
    </AuthLayout>
  );
}
