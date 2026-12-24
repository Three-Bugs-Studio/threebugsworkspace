import { Metadata } from 'next';
import { DashboardPageContent } from '@/features/projects';

export const metadata: Metadata = {
  title: 'Dashboard | Three Bugs Workspace',
  description: 'Manage your workspaces, projects, and active Kanban tasks.',
};

export default function DashboardPage() {
  return <DashboardPageContent />;
}
