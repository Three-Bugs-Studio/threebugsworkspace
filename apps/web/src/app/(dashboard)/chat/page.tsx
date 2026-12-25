import { Metadata } from 'next';
import { ChatPageContent } from '@/features/chat';

export const metadata: Metadata = { title: 'Chat | Three Bugs Workspace' };

export default function Page() {
  return <ChatPageContent />;
}
