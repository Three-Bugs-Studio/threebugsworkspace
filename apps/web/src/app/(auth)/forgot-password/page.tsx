import { Metadata } from 'next';
import { AuthLayout, ForgotPasswordForm } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Forgot password | Three Bugs Workspace',
};

export default function Page() {
  return (
    <AuthLayout title="Forgot your password?" subtitle="We send you a link to choose a new one.">
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
