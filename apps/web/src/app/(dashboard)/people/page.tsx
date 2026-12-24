import { Metadata } from 'next';
import { PeoplePageContent } from '@/features/people';

export const metadata: Metadata = { title: 'People | Three Bugs Workspace' };

export default function Page() {
  return <PeoplePageContent />;
}
