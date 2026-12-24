'use client';

import React, { useState } from 'react';
import { OrganizationMemberDto, UserRole } from '@threebugs/types';
import { Button, ErrorMessage } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useInvitations, useMembers, useRevokeInvitation } from '../hooks/use-people';
import { ROLE_LABELS } from '../roles';
import { InviteDialog } from './invite-dialog';
import { MemberDialog } from './member-dialog';

const rowStyles = 'flex flex-wrap items-center gap-x-4 gap-y-2 p-4';
const countProjects = (count: number) => `${count} ${count === 1 ? 'project' : 'projects'}`;

export function PeoplePageContent() {
  const { data: me } = useMe();
  const members = useMembers();
  const invitations = useInvitations();
  const revoke = useRevokeInvitation();
  const [isInviting, setIsInviting] = useState(false);
  const [editing, setEditing] = useState<OrganizationMemberDto | null>(null);

  if (members.isPending) {
    return <p role="status" className="font-mono text-sm text-text-muted">Loading…</p>;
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

      <ul aria-label="Members" className="divide-y divide-line border border-line bg-bg-card">
        {members.data.map((member) => (
          <li key={member.id} className={rowStyles}>
            <div className="min-w-0 flex-1 basis-48">
              <p className="truncate text-sm font-medium">{member.name}</p>
              <p className="truncate text-xs text-text-muted">{member.email}</p>
            </div>
            <span className="font-mono text-xs text-text-muted">
              {ROLE_LABELS[member.role]}
              {member.role === UserRole.CLIENT && `, sees ${countProjects(member.projectIds.length)}`}
            </span>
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

      <h2 className="mb-4 mt-10 font-semibold">Waiting for an answer</h2>
      <div className="space-y-4">
        <ErrorMessage error={revoke.error} />
        {!invitations.data && <ErrorMessage error={invitations.error} onRetry={() => invitations.refetch()} />}
        {invitations.data?.length === 0 && <p className="text-sm text-text-muted">No open invites.</p>}
        {invitations.data && invitations.data.length > 0 && (
          <ul aria-label="Open invites" className="divide-y divide-line border border-line bg-bg-card">
            {invitations.data.map((invitation) => {
              const expiresAt = new Date(invitation.expiresAt);
              return (
                <li key={invitation.id} className={rowStyles}>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-medium">{invitation.email}</p>
                    <p className="text-xs text-text-muted">
                      {expiresAt < new Date() ? 'Expired on' : 'Open until'}{' '}
                      {expiresAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-text-muted">
                    {ROLE_LABELS[invitation.role]}
                    {invitation.role === UserRole.CLIENT && `, ${countProjects(invitation.projectIds.length)}`}
                  </span>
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
