import { Metadata } from 'next';
import { AuthLayout, ConfirmEmailForm } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Confirm email | Three Bugs Workspace',
  // The address holds a secret token, so it must not leave this site.
  referrer: 'no-referrer',
  robots: { index: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthLayout title="Confirm your email address" subtitle="Use this address for your account.">
      <ConfirmEmailForm token={token ?? ''} />
    </AuthLayout>
  );
}
