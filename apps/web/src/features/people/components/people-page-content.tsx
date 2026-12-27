'use client';

import React, { useState } from 'react';
import { OrganizationMemberDto, UserRole } from '@threebugs/types';
import { Button, ErrorMessage, listMotion, Loading } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { useFormats, useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useInvitations, useMembers, useRevokeInvitation } from '../hooks/use-people';
import { ROLE_LABELS } from '../roles';
import { InviteDialog } from './invite-dialog';
import { MemberDialog } from './member-dialog';

const rowStyles = 'flex items-center gap-4 p-4 sm:px-6';
// On phones the role stands below the name, so that the button stays at the right.
const textStyles = 'flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center';
const countProjects = (count: number) => `${count} ${count === 1 ? 'project' : 'projects'}`;

export function PeoplePageContent() {
  const formats = useFormats();
  const { data: me } = useMe();
  const members = useMembers();
  const invitations = useInvitations();
  const revoke = useRevokeInvitation();
  const [isInviting, setIsInviting] = useState(false);
  const [editing, setEditing] = useState<OrganizationMemberDto | null>(null);

  if (members.isPending) {
    return <Loading />;
  }
  if (!members.data) {
    return <ErrorMessage error={members.error} onRetry={() => members.refetch()} />;
  }

  return (
    <>
      <PageHeader label="Studio" title="People">
        <Button type="button" onClick={() => setIsInviting(true)}>
          Invite someone
        </Button>
      </PageHeader>

      <ul ref={listMotion} aria-label="Members" className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg-card">
        {members.data.map((member) => (
          <li key={member.id} className={rowStyles}>
            <Avatar name={member.name} className="h-10 w-10" />
            <div className={textStyles}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{member.name}</p>
                <p className="truncate text-xs text-text-muted">{member.email}</p>
              </div>
              <span className="text-sm text-text-muted">
                {ROLE_LABELS[member.role]}
                {member.role === UserRole.CLIENT && `, sees ${countProjects(member.projectIds.length)}`}
                {member.hasTwoFactor && ', two-factor login'}
              </span>
            </div>
            {member.id !== me?.id && (member.role !== UserRole.OWNER || me?.role === UserRole.OWNER) && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label={`Edit ${member.name}`}
                onClick={() => setEditing(member)}
              >
                Edit
              </Button>
            )}
          </li>
        ))}
      </ul>

      <h2 className="mb-4 mt-12 text-lg font-semibold">Waiting for an answer</h2>
      <div className="space-y-4">
        <ErrorMessage error={revoke.error} />
        {!invitations.data && <ErrorMessage error={invitations.error} onRetry={() => invitations.refetch()} />}
        {invitations.data?.length === 0 && <p className="text-sm text-text-muted">No open invites.</p>}
        {invitations.data && invitations.data.length > 0 && (
          <ul ref={listMotion} aria-label="Open invites" className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg-card">
            {invitations.data.map((invitation) => {
              const expiresAt = new Date(invitation.expiresAt);
              return (
                <li key={invitation.id} className={rowStyles}>
                  <div className={textStyles}>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium">{invitation.email}</p>
                      <p className="text-xs text-text-muted">
                        {expiresAt < new Date() ? 'Expired on' : 'Open until'}{' '}
                        {formats.date(expiresAt)}
                      </p>
                    </div>
                    <span className="text-sm text-text-muted">
                      {ROLE_LABELS[invitation.role]}
                      {invitation.role === UserRole.CLIENT && `, ${countProjects(invitation.projectIds.length)}`}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={revoke.isPending}
                    aria-label={`Cancel invite for ${invitation.email}`}
                    onClick={() => revoke.mutate(invitation.id)}
                  >
                    Cancel invite
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {isInviting && <InviteDialog onClose={() => setIsInviting(false)} />}
      {editing && <MemberDialog member={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
