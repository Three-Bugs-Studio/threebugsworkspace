'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ProfileDto } from '@threebugs/types';
import { Button, Field, inputStyles } from '@threebugs/ui';
import { useDeleteStudio, useStudioContents } from '../hooks/use-settings';
import { DeleteDialog } from './delete-dialog';
import { Section } from './section';

const count = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;

/** Only for owners. */
export function DeleteStudioSection({ me, studioName }: { me: ProfileDto; studioName: string }) {
  const remove = useDeleteStudio();
  const { data: contents } = useStudioContents();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');

  return (
    <Section title="Delete the studio">
      <p className="text-sm text-text-muted">
        Everything in it is deleted: projects, tasks, tickets, chats, ideas, files and the audit log. The people keep
        their accounts.
      </p>
      <Button type="button" variant="danger" data-leaves-page onClick={() => setIsOpen(true)}>
        Delete studio
      </Button>
      {isOpen && (
        <DeleteDialog
          title={`Delete ${studioName}?`}
          me={me}
          error={remove.error}
          isPending={remove.isPending}
          onConfirm={(person) => remove.mutate({ ...person, name })}
          onClose={() => {
            remove.reset();
            setName('');
            setIsOpen(false);
          }}
        >
          <p className="text-sm">
            {contents &&
              `${count(contents.projects, 'project', 'projects')} and ${count(contents.tasks, 'task', 'tasks')} are deleted. ${count(contents.people, 'person loses', 'people lose')} access. `}
            There is no way back.
          </p>
          <p className="text-sm text-text-muted">
            A paid plan is cancelled right away. This does not pay anything back by itself, see our{' '}
            <Link href="/refunds" target="_blank" className="text-brand-orange underline">
              refund rules
            </Link>
            .
          </p>
          <Field label="Name of the studio" hint={`Type ${studioName} to confirm.`}>
            <input
              required
              autoComplete="off"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputStyles}
            />
          </Field>
        </DeleteDialog>
      )}
    </Section>
  );
}
