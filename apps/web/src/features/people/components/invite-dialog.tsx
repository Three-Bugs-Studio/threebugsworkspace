'use client';

import React, { useState } from 'react';
import { UserRole } from '@threebugs/types';
import { Button, Dialog, ErrorMessage, Field, inputStyles, toast } from '@threebugs/ui';
import { useInvite } from '../hooks/use-people';
import { ProjectPicker } from './project-picker';
import { RolePicker } from './role-picker';

export function InviteDialog({ onClose }: { onClose: () => void }) {
  const invite = useInvite();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(UserRole.CLIENT);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const isClient = role === UserRole.CLIENT;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    invite.mutate(
      { email, role, ...(isClient && { projectIds }) },
      {
        onSuccess: () => {
          onClose();
          toast('Invite sent');
        },
      },
    );
  };

  return (
    <Dialog title="Invite someone" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email">
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.com"
            className={inputStyles}
          />
        </Field>
        <RolePicker value={role} onChange={setRole} />
        {isClient && <ProjectPicker selected={projectIds} onChange={setProjectIds} />}
        <ErrorMessage error={invite.error} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={invite.isPending} disabled={(isClient && projectIds.length === 0)}>
            Send invite
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
