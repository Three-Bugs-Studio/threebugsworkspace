import React, { useState } from 'react';
import { ConfirmPersonInput, ProfileDto } from '@threebugs/types';
import { Button, closeDialog, Dialog, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { PasswordInput } from '@/components/password-input';

interface DeleteDialogProps {
  title: string;
  me: ProfileDto;
  error: Error | null;
  isPending: boolean;
  onConfirm: (person: ConfirmPersonInput) => void;
  onClose: () => void;
  /** What will be gone, and fields that only this question has. */
  children: React.ReactNode;
}

/** Asks for the password, or the email address of an account without one, before something is deleted for good. */
export function DeleteDialog({ title, me, error, isPending, onConfirm, onClose, children }: DeleteDialogProps) {
  const [answer, setAnswer] = useState('');

  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm(me.hasPassword ? { password: answer } : { email: answer });
        }}
        className="space-y-4"
      >
        {children}
        {me.hasPassword ? (
          <Field label="Your password">
            <PasswordInput
              required
              autoComplete="current-password"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
            />
          </Field>
        ) : (
          <Field label="Your email address" hint={`Type ${me.email} to confirm.`}>
            <input
              type="email"
              required
              autoComplete="off"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              className={inputStyles}
            />
          </Field>
        )}
        <ErrorMessage error={error} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" onClick={closeDialog}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={isPending}>
            Delete for good
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
