'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ProfileDto } from '@threebugs/types';
import { Button, closeDialog, confirm, Dialog, ErrorMessage, toast } from '@threebugs/ui';
import { CodeField, TwoFactorSetup, useTurnOffTwoFactor } from '@/features/auth';
import { Section } from './section';

const FEW_CODES = 3;

/** Lets everyone protect their own account with a second step. */
export function TwoFactorSection({ me }: { me: ProfileDto }) {
  const [isOpen, setIsOpen] = useState(false);
  // During an update the old API can still answer. It does not know this yet.
  if (!me.twoFactor) return null;
  const { isOn, recoveryCodesLeft } = me.twoFactor;

  return (
    <Section title="Two-factor login">
      <p className="text-sm text-text-muted">
        {isOn
          ? `On. Each login also asks for a code from your app. You have ${recoveryCodesLeft} recovery ${recoveryCodesLeft === 1 ? 'code' : 'codes'} left.`
          : 'Off. Turn it on, and a login also asks for a code from your phone. Then a stolen password alone opens nothing.'}
      </p>
      {isOn && recoveryCodesLeft <= FEW_CODES && (
        <p role="status" className="text-sm">
          To get 10 new recovery codes, turn it off and on again.
        </p>
      )}
      <Button type="button" size="sm" variant={isOn ? 'danger' : 'primary'} onClick={() => setIsOpen(true)}>
        {isOn ? 'Turn off' : 'Turn on'}
      </Button>
      {isOpen && <TwoFactorDialog me={me} onClose={() => setIsOpen(false)} />}
    </Section>
  );
}

function TwoFactorDialog({ me, onClose }: { me: ProfileDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  // The profile can load again while the recovery codes are on the screen. They must stay there.
  const [wasOn] = useState(me.twoFactor.isOn);
  const [hasCodes, setHasCodes] = useState(false);

  const finish = () => {
    onClose();
    return queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  const handleClose = async () => {
    const question = {
      title: 'Did you save the recovery codes?',
      text: 'You cannot see them again. Without them and without your phone, you cannot log in.',
      action: 'Close',
      cancel: 'Go back',
    };
    if (!hasCodes || (await confirm(question))) await finish();
  };

  return wasOn ? (
    <Dialog title="Turn off two-factor login?" onClose={onClose}>
      <TurnOffForm onDone={onClose} />
    </Dialog>
  ) : (
    <Dialog title="Turn on two-factor login" onClose={handleClose}>
      <TwoFactorSetup me={me} onTurnedOn={() => setHasCodes(true)} onDone={finish} />
    </Dialog>
  );
}

function TurnOffForm({ onDone }: { onDone: () => void }) {
  const turnOff = useTurnOffTwoFactor();
  const [code, setCode] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    turnOff.mutate(code, {
      onSuccess: () => {
        onDone();
        toast('Two-factor login is off');
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-text-muted">After that, your password alone is enough to log in.</p>
      <CodeField value={code} onChange={setCode} />
      <ErrorMessage error={turnOff.error} />
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" onClick={closeDialog}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" isLoading={turnOff.isPending}>
          Turn off
        </Button>
      </div>
    </form>
  );
}
