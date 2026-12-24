import { Metadata } from 'next';
import { SettingsPageContent } from '@/features/settings';

export const metadata: Metadata = { title: 'Settings | Three Bugs Workspace' };

export default function Page() {
  return <SettingsPageContent />;
}
