'use client';

import React, { useState } from 'react';
import { Field, inputStyles } from '@threebugs/ui';

interface CodeFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** Takes a code from the app, or a recovery code from people who do not have their phone. */
export function CodeField({ value, onChange }: CodeFieldProps) {
  const [isRecovery, setIsRecovery] = useState(false);

  return (
    <div>
      <Field
        label={isRecovery ? 'Recovery code' : 'Code from your app'}
        hint={isRecovery ? 'One of the 10 codes you saved. Each works once.' : 'Six digits. They change every 30 seconds.'}
      >
        <input
          // A new field, so that the phone shows the right keyboard and the focus moves to it.
          key={String(isRecovery)}
          autoFocus
          required
          autoComplete={isRecovery ? 'off' : 'one-time-code'}
          inputMode={isRecovery ? 'text' : 'numeric'}
          autoCapitalize="none"
          spellCheck={false}
          maxLength={50}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputStyles}
        />
      </Field>
      <button
        type="button"
        onClick={() => {
          setIsRecovery(!isRecovery);
          onChange('');
        }}
        className="mt-2 inline-block py-2 text-sm font-medium text-brand-orange hover:underline"
      >
        {isRecovery ? 'Use a code from the app' : 'No phone? Use a recovery code'}
      </button>
    </div>
  );
}
