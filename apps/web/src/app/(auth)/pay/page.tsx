import { Metadata } from 'next';
import { AuthLayout } from '@/features/auth';
import { Pay } from '@/features/billing';

export const metadata: Metadata = { title: 'Payment | Three Bugs Workspace', robots: { index: false } };

/** Open without a login, because emails of Paddle link here too. */
export default async function Page({ searchParams }: { searchParams: Promise<{ _ptxn?: string }> }) {
  const { _ptxn } = await searchParams;
  return (
    <AuthLayout title="Payment" subtitle="Paddle takes the payment for us.">
      <Pay hasPayment={Boolean(_ptxn)} />
    </AuthLayout>
  );
}
