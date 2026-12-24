import React from 'react';
import { AuthLayout, RegisterForm } from '@/features/auth';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create Account | Three Bugs Workspace',
  description: 'Create a free Three Bugs Workspace account to start collaborating with your engineering team.',
};

export default function RegisterPage() {
  return (
    <AuthLayout
      title="Create your account"
      subtitle="Your own workspace is created with it."
    >
      <RegisterForm />
    </AuthLayout>
  );
}
