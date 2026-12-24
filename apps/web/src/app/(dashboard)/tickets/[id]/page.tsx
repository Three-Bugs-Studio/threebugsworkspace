import { Metadata } from 'next';
import { TicketPageContent } from '@/features/tickets';

export const metadata: Metadata = { title: 'Ticket | Three Bugs Workspace' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TicketPageContent ticketId={id} />;
}
