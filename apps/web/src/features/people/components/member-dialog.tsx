'use client';

import React, { useState } from 'react';
import { OrganizationMemberDto, UserRole } from '@threebugs/types';
import { Button, Dialog, ErrorMessage } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { useRemoveMember, useUpdateMember } from '../hooks/use-people';
import { ProjectPicker } from './project-picker';
import { RolePicker } from './role-picker';

export function MemberDialog({ member, onClose }: { member: OrganizationMemberDto; onClose: () => void }) {
  const { data: me } = useMe();
  const save = useUpdateMember(member.id);
  const remove = useRemoveMember();
  const [role, setRole] = useState(member.role);
  const [projectIds, setProjectIds] = useState(member.projectIds);
  const isClient = role === UserRole.CLIENT;
  const isBusy = save.isPending || remove.isPending;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({ role, ...(isClient && { projectIds }) }, { onSuccess: onClose });
  };

  const handleRemove = () => {
    if (window.confirm(`Remove ${member.name}? They lose access to every project right away.`)) {
      remove.mutate(member.id, { onSuccess: onClose });
    }
  };

  return (
    <Dialog title={member.name} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <RolePicker value={role} onChange={setRole} withOwner={me?.role === UserRole.OWNER} />
        {isClient && <ProjectPicker selected={projectIds} onChange={setProjectIds} />}
        <ErrorMessage error={save.error ?? remove.error} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="danger" disabled={isBusy} onClick={handleRemove} className="mr-auto">
            Remove
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
