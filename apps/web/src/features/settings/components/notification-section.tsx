'use client';

import React from 'react';
import { NotificationType, ProfileDto, UserRole } from '@threebugs/types';
import { ErrorMessage, switchStyles } from '@threebugs/ui';
import { useCanManagePeople } from '@/features/auth';
import { useUpdateProfile } from '../hooks/use-settings';
import { Section } from './section';

const LABELS: Record<NotificationType, string> = {
  [NotificationType.ASSIGNED]: 'A task is assigned to me',
  [NotificationType.MENTIONED]: 'Someone mentions me',
  [NotificationType.COMMENTED]: 'Someone comments on my task',
  [NotificationType.TICKET_OPENED]: 'A client opens a ticket',
  [NotificationType.TICKET_UPDATED]: 'My ticket is answered or changed',
  [NotificationType.IDEA_UPDATED]: 'An idea I voted for moves on',
  [NotificationType.APPROVAL_REQUESTED]: 'The studio asks for my approval',
  [NotificationType.APPROVAL_GIVEN]: 'A client approves a task',
  [NotificationType.CHANGES_REQUESTED]: 'A client asks for changes',
};

const CLIENT_ONLY = [NotificationType.APPROVAL_REQUESTED];
const TEAM_ONLY = [NotificationType.APPROVAL_GIVEN, NotificationType.CHANGES_REQUESTED];

const toggle = (list: NotificationType[], type: NotificationType) =>
  list.includes(type) ? list.filter((other) => other !== type) : [...list, type];

export function NotificationSection({ me }: { me: ProfileDto }) {
  const update = useUpdateProfile();
  const canManageStudio = useCanManagePeople();
  // Only owners and admins are told about new tickets.
  const types = (Object.keys(LABELS) as NotificationType[]).filter(
    (type) =>
      (type !== NotificationType.TICKET_OPENED || canManageStudio) &&
      !(me.role === UserRole.CLIENT ? TEAM_ONLY : CLIENT_ONLY).includes(type),
  );

  return (
    <Section title="Notifications">
      <ErrorMessage error={update.error} />
      {me.role !== UserRole.CLIENT && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-b border-line pb-4 text-sm">
          <span>
            Email me what is due
            <span className="block text-xs text-text-muted">
              Once a day after 8:00: your own tasks that are late, or due today or tomorrow.
            </span>
          </span>
          {/* As wide as the column below, so that the switches stand in one line. */}
          <span className="flex w-16 shrink-0 justify-center">
            <input
              type="checkbox"
              role="switch"
              checked={me.dueReminders}
              onChange={() => update.mutate({ dueReminders: !me.dueReminders })}
              className={switchStyles}
            />
          </span>
        </label>
      )}
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-text-muted">
          <tr>
            <th scope="col" className="pb-2 font-normal">Tell me when</th>
            <th scope="col" className="w-16 pb-2 text-center font-normal">In app</th>
            <th scope="col" className="w-16 pb-2 text-center font-normal">Email</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {types.map((type) => (
            <tr key={type}>
              <th scope="row" className="py-1 pr-2 font-normal">{LABELS[type]}</th>
              <td>
                <label className="flex h-11 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label={`${LABELS[type]}: in the app`}
                    checked={!me.mutedNotifications.includes(type)}
                    onChange={() => update.mutate({ mutedNotifications: toggle(me.mutedNotifications, type) })}
                    className={switchStyles}
                  />
                </label>
              </td>
              <td>
                <label className="flex h-11 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label={`${LABELS[type]}: by email`}
                    checked={me.emailNotifications.includes(type)}
                    onChange={() => update.mutate({ emailNotifications: toggle(me.emailNotifications, type) })}
                    className={switchStyles}
                  />
                </label>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
