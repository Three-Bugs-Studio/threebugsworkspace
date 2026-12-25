import { Metadata } from 'next';
import { AuthLayout, ResetPasswordForm } from '@/features/auth';

export const metadata: Metadata = {
  title: 'New password | Three Bugs Workspace',
  // The address holds a secret token, so it must not leave this site.
  referrer: 'no-referrer',
  robots: { index: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthLayout title="Choose a new password" subtitle="You then sign in with it everywhere.">
      <ResetPasswordForm token={token ?? ''} />
    </AuthLayout>
  );
}
