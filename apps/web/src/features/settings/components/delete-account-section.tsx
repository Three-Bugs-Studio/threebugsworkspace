'use client';

import React, { useState } from 'react';
import { ProfileDto, UserRole } from '@threebugs/types';
import { Button } from '@threebugs/ui';
import { useDeleteAccount } from '../hooks/use-settings';
import { DeleteDialog } from './delete-dialog';
import { Section } from './section';

/** Lets everyone delete their own account. */
export function DeleteAccountSection({ me }: { me: ProfileDto }) {
  const remove = useDeleteAccount();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Section title="Delete your account">
      <p className="text-sm text-text-muted">
        Your name, email address, picture and logins are erased. What you wrote stays for the studio, under the name
        &quot;Deleted person&quot;.
        {me.organization &&
          me.role === UserRole.OWNER &&
          ' If you are the only owner, make someone else an owner first, or delete the studio.'}
      </p>
      <Button type="button" variant="danger" data-leaves-page onClick={() => setIsOpen(true)}>
        Delete account
      </Button>
      {isOpen && (
        <DeleteDialog
          title="Delete your account?"
          me={me}
          error={remove.error}
          isPending={remove.isPending}
          onConfirm={(person) => remove.mutate(person)}
          onClose={() => {
            remove.reset();
            setIsOpen(false);
          }}
        >
          <p className="text-sm text-text-muted">You are logged out everywhere. There is no way back.</p>
        </DeleteDialog>
      )}
    </Section>
  );
}
