import { Metadata } from 'next';
import { AuditPageContent } from '@/features/audit';

export const metadata: Metadata = { title: 'Audit log | Three Bugs Workspace' };

export default function Page() {
  return <AuditPageContent />;
}
