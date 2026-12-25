import { Metadata } from 'next';
import { IdeasPageContent } from '@/features/ideas';

export const metadata: Metadata = { title: 'Ideas | Three Bugs Workspace' };

export default function Page() {
  return <IdeasPageContent />;
}
