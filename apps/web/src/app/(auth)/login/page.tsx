import React from 'react';
import { AuthLayout, LoginForm } from '@/features/auth';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In | Three Bugs Workspace',
  description: 'Sign in to your Three Bugs Workspace account to manage projects, tasks, and team collaboration.',
};

export default function LoginPage() {
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Enter your credentials to access your workspaces and active projects."
    >
      <LoginForm />
    </AuthLayout>
  );
}
