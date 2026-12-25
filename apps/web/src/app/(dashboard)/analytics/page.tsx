import { Metadata } from 'next';
import { AnalyticsPageContent } from '@/features/analytics';

export const metadata: Metadata = { title: 'Analytics | Three Bugs Workspace' };

export default function Page() {
  return <AnalyticsPageContent />;
}
