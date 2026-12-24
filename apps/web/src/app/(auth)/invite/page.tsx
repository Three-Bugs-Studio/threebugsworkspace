import { Metadata } from 'next';
import { InvitePageContent } from '@/features/people';

export const metadata: Metadata = {
  title: 'Your invite | Three Bugs Workspace',
  // The address holds a secret token, so it must not leave this site.
  referrer: 'no-referrer',
  robots: { index: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <InvitePageContent token={token ?? ''} />;
}
