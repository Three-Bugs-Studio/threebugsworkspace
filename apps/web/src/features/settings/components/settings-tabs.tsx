import React from 'react';
import Link from 'next/link';
import { cn } from '@threebugs/ui';

export const TABS = { account: 'Account', notifications: 'Notifications', studio: 'Studio', connections: 'Connections' };
export type SettingsTab = keyof typeof TABS;

/** Links, so that Back, a reload and the links in emails open the right part. */
export function SettingsTabs({ tabs, active }: { tabs: SettingsTab[]; active: SettingsTab }) {
  return (
    <nav aria-label="Settings" className="flex gap-4 border-b border-line sm:gap-6">
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={{ pathname: '/settings', query: { tab } }}
          scroll={false}
          aria-current={tab === active ? 'page' : undefined}
          className={cn(
            '-mb-px flex h-11 items-center border-b-2 border-transparent text-sm font-medium text-text-muted hover:text-text-light',
            tab === active && 'border-brand-orange text-text-light',
          )}
        >
          {TABS[tab]}
        </Link>
      ))}
    </nav>
  );
}
