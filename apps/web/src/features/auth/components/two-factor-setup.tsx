'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ProfileDto, TwoFactorStartDto } from '@threebugs/types';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { ConfirmPersonField, toPerson } from '@/components/confirm-person-field';
import { CopyField } from '@/components/copy-field';
import { useStartTwoFactor, useTurnOnTwoFactor } from '../hooks/use-two-factor';
import { RecoveryCodes } from './recovery-codes';

interface TwoFactorSetupProps {
  me: ProfileDto;
  /** It is on, and the recovery codes are on the screen. */
  onTurnedOn?: () => void;
  onDone: () => void;
}

/** Turns on two-factor login: who are you, scan the picture, save the recovery codes. */
export function TwoFactorSetup({ me, onTurnedOn, onDone }: TwoFactorSetupProps) {
  const start = useStartTwoFactor();
  const turnOn = useTurnOnTwoFactor();
  const [answer, setAnswer] = useState('');

  if (turnOn.data) return <RecoveryCodes codes={turnOn.data.recoveryCodes} onDone={onDone} />;
  if (start.data) {
    return (
      <ScanForm
        app={start.data}
        error={turnOn.error}
        isPending={turnOn.isPending}
        onCode={(code) => turnOn.mutate(code, { onSuccess: onTurnedOn })}
      />
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        start.mutate(toPerson(me, answer));
      }}
      className="space-y-4"
    >
      <p className="text-sm text-text-muted">
        You need an app for codes on your phone, such as Google Authenticator, Microsoft Authenticator or your password
        manager.
      </p>
      <ConfirmPersonField me={me} value={answer} onChange={setAnswer} />
      <ErrorMessage error={start.error} />
      <Button type="submit" isLoading={start.isPending}>
        Continue
      </Button>
    </form>
  );
}

interface ScanFormProps {
  app: TwoFactorStartDto;
  error: Error | null;
  isPending: boolean;
  onCode: (code: string) => void;
}

/** The first code proves that the app has the right secret. */
function ScanForm({ app, error, isPending, onCode }: ScanFormProps) {
  const [code, setCode] = useState('');

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onCode(code);
      }}
      className="space-y-4"
    >
      <p className="text-sm text-text-muted">Scan this picture with the app.</p>
      {/* Always dark on white, because not every camera reads it the other way around. */}
      <QRCodeSVG value={app.address} size={192} marginSize={4} title="Picture to scan with your app" className="mx-auto rounded-md" />
      <p className="text-sm text-text-muted">
        Is the app on this device?{' '}
        <a href={app.address} className="inline-block py-2 font-medium text-brand-orange hover:underline">
          Open it here
        </a>
        , or type in the key:
      </p>
      <CopyField label="Key" value={app.secret} />
      <Field label="Code from your app" hint="Six digits. They change every 30 seconds.">
        <input
          required
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={10}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className={inputStyles}
        />
      </Field>
      <ErrorMessage error={error} />
      <Button type="submit" isLoading={isPending}>
        Turn on
      </Button>
    </form>
  );
}
