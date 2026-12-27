import React from 'react';
import { ConfirmPersonInput, ProfileDto } from '@threebugs/types';
import { Field, inputStyles } from '@threebugs/ui';
import { PasswordInput } from './password-input';

interface ConfirmPersonFieldProps {
  me: ProfileDto;
  value: string;
  onChange: (value: string) => void;
}

/** What the API takes as proof: the password, or the email address of an account without one. */
export const toPerson = (me: ProfileDto, value: string): ConfirmPersonInput =>
  me.hasPassword ? { password: value } : { email: value };

/** Asks who is there, before something that an open laptop must not be enough for. */
export function ConfirmPersonField({ me, value, onChange }: ConfirmPersonFieldProps) {
  return me.hasPassword ? (
    <Field label="Your password">
      <PasswordInput
        required
        autoComplete="current-password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  ) : (
    <Field label="Your email address" hint={`Type ${me.email} to confirm.`}>
      <input
        type="email"
        required
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputStyles}
      />
    </Field>
  );
}
