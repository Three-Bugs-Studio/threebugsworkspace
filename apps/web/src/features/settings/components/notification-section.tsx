'use client';

import React from 'react';
import { NotificationType, ProfileDto } from '@threebugs/types';
import { ErrorMessage } from '@threebugs/ui';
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
};

const toggle = (list: NotificationType[], type: NotificationType) =>
  list.includes(type) ? list.filter((other) => other !== type) : [...list, type];

export function NotificationSection({ me }: { me: ProfileDto }) {
  const update = useUpdateProfile();
  const canManageStudio = useCanManagePeople();
  // Only owners and admins are told about new tickets.
  const types = (Object.keys(LABELS) as NotificationType[]).filter(
    (type) => type !== NotificationType.TICKET_OPENED || canManageStudio,
  );

  return (
    <Section title="Notifications">
      <ErrorMessage error={update.error} />
      <table className="w-full text-left text-sm">
        <thead className="font-mono text-xs uppercase text-text-muted">
          <tr>
            <th scope="col" className="pb-2 font-normal">Tell me when</th>
            <th scope="col" className="w-16 pb-2 text-center font-normal">In app</th>
            <th scope="col" className="w-16 pb-2 text-center font-normal">Email</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {types.map((type) => (
            <tr key={type}>
              <th scope="row" className="py-3 pr-2 font-normal">{LABELS[type]}</th>
              <td className="text-center">
                <input
                  type="checkbox"
                  aria-label={`${LABELS[type]}: in the app`}
                  checked={!me.mutedNotifications.includes(type)}
                  onChange={() => update.mutate({ mutedNotifications: toggle(me.mutedNotifications, type) })}
                  className="h-5 w-5 accent-brand-orange"
                />
              </td>
              <td className="text-center">
                <input
                  type="checkbox"
                  aria-label={`${LABELS[type]}: by email`}
                  checked={me.emailNotifications.includes(type)}
                  onChange={() => update.mutate({ emailNotifications: toggle(me.emailNotifications, type) })}
                  className="h-5 w-5 accent-brand-orange"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
