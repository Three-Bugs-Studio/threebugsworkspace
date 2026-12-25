import { Metadata } from 'next';
import { TicketsPageContent } from '@/features/tickets';

export const metadata: Metadata = { title: 'Tickets | Three Bugs Workspace' };

export default function Page() {
  return <TicketsPageContent />;
}
