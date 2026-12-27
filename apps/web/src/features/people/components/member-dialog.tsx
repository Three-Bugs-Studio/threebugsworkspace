'use client';

import React, { useState } from 'react';
import { OrganizationMemberDto, UserRole } from '@threebugs/types';
import { Button, confirm, Dialog, ErrorMessage, toast } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { useRemoveMember, useRemoveTwoFactor, useUpdateMember } from '../hooks/use-people';
import { ProjectPicker } from './project-picker';
import { RolePicker } from './role-picker';

export function MemberDialog({ member, onClose }: { member: OrganizationMemberDto; onClose: () => void }) {
  const { data: me } = useMe();
  const save = useUpdateMember(member.id);
  const remove = useRemoveMember();
  const removeTwoFactor = useRemoveTwoFactor();
  const [role, setRole] = useState(member.role);
  const [projectIds, setProjectIds] = useState(member.projectIds);
  const isClient = role === UserRole.CLIENT;
  const isBusy = save.isPending || remove.isPending || removeTwoFactor.isPending;

  const close = (message: string) => {
    onClose();
    toast(message);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({ role, ...(isClient && { projectIds }) }, { onSuccess: () => close('Saved') });
  };

  const handleRemove = async () => {
    if (await confirm({ title: `Remove ${member.name}?`, text: 'They lose access to every project right away.', action: 'Remove' })) {
      remove.mutate(member.id, { onSuccess: () => close(`${member.name} is removed`) });
    }
  };

  const handleRemoveTwoFactor = async () => {
    const question = {
      title: `Remove two-factor login from ${member.name}?`,
      text: 'Do this only if they lost their phone and their recovery codes. Call them first: a stranger with their password could be asking. After that, the password alone is enough.',
      action: 'Remove it',
    };
    if (await confirm(question)) {
      removeTwoFactor.mutate(member.id, { onSuccess: () => close('Two-factor login is removed') });
    }
  };

  return (
    <Dialog title={member.name} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <RolePicker value={role} onChange={setRole} withOwner={me?.role === UserRole.OWNER} />
        {isClient && <ProjectPicker selected={projectIds} onChange={setProjectIds} />}
        {member.hasTwoFactor && me?.role === UserRole.OWNER && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            Lost their phone and codes?
            <Button type="button" variant="secondary" size="sm" isLoading={removeTwoFactor.isPending} disabled={isBusy} onClick={handleRemoveTwoFactor}>
              Remove two-factor login
            </Button>
          </div>
        )}
        <ErrorMessage error={save.error ?? remove.error ?? removeTwoFactor.error} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="danger" isLoading={remove.isPending} disabled={isBusy} onClick={handleRemove} className="mr-auto">
            Remove
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={save.isPending} disabled={isBusy}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
