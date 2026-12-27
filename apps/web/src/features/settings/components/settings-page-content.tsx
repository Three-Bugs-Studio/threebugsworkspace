'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { useCanManagePeople, useIsOwner, useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { DeleteAccountSection } from './delete-account-section';
import { DeleteStudioSection } from './delete-studio-section';
import { EmailSection } from './email-section';
import { GuideSection } from './guide-section';
import { NotificationSection } from './notification-section';
import { ProfileSection } from './profile-section';
import { SecuritySection } from './security-section';
import { SessionsSection } from './sessions-section';
import { SettingsTab, SettingsTabs } from './settings-tabs';
import { SlackSection } from './slack-section';
import { SsoSection } from './sso-section';
import { StudioSection } from './studio-section';
import { ThemeSection } from './theme-section';
import { TwoFactorSection } from './two-factor-section';

/** Everything a person or a studio can set, one part at a time. */
export function SettingsPageContent() {
  const { data: me } = useMe();
  const canManageStudio = useCanManagePeople();
  const isOwner = useIsOwner();
  const wanted = useSearchParams().get('tab');
  // The app frame shows this page only after the profile is loaded.
  if (!me) return null;

  const tabs: SettingsTab[] = canManageStudio
    ? ['account', 'notifications', 'studio', 'connections']
    : ['account', 'notifications'];
  const active = tabs.find((tab) => tab === wanted) ?? 'account';

  return (
    <div className="max-w-3xl">
      <PageHeader label="Account" title="Settings" />
      <div className="space-y-6">
        <SettingsTabs tabs={tabs} active={active} />
        {active === 'account' && (
          <>
            <ProfileSection me={me} />
            <EmailSection me={me} />
            <TwoFactorSection me={me} />
            <ThemeSection />
            <SessionsSection />
            <GuideSection />
            <DeleteAccountSection me={me} />
          </>
        )}
        {active === 'notifications' && <NotificationSection me={me} />}
        {active === 'studio' && me.organization && (
          <>
            <StudioSection settings={me.organization} />
            {isOwner && <SecuritySection me={me} />}
            {isOwner && <DeleteStudioSection me={me} studioName={me.organization.name} />}
          </>
        )}
        {active === 'connections' && (
          <>
            <SlackSection />
            {isOwner && <SsoSection />}
          </>
        )}
      </div>
    </div>
  );
}
