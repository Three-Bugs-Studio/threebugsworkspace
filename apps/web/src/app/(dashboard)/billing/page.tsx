import { Metadata } from 'next';
import { BillingPageContent } from '@/features/billing';

export const metadata: Metadata = { title: 'Billing | Three Bugs Workspace' };

export default async function Page({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
  return <BillingPageContent isPaid={paid === '1'} />;
}
