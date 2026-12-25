'use client';

import React from 'react';
import { useCanManagePeople, useIsOwner, useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { EmailSection } from './email-section';
import { NotificationSection } from './notification-section';
import { ProfileSection } from './profile-section';
import { SessionsSection } from './sessions-section';
import { SlackSection } from './slack-section';
import { SsoSection } from './sso-section';
import { StudioSection } from './studio-section';
import { ThemeSection } from './theme-section';

export function SettingsPageContent() {
  const { data: me } = useMe();
  const canManageStudio = useCanManagePeople();
  const isOwner = useIsOwner();
  // The app frame shows this page only after the profile is loaded.
  if (!me) return null;

  return (
    <>
      <PageHeader label="Account" title="Settings" />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ProfileSection me={me} />
        <NotificationSection me={me} />
        <EmailSection me={me} />
        <div className="space-y-6">
          <ThemeSection />
          <SessionsSection />
          {canManageStudio && me.organization && <StudioSection settings={me.organization} />}
          {canManageStudio && <SlackSection />}
        </div>
        {isOwner && <SsoSection />}
      </div>
    </>
  );
}
