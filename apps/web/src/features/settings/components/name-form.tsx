'use client';

import React, { useState } from 'react';
import { Button, Field, inputStyles } from '@threebugs/ui';
import { useUnsavedWarning } from '../hooks/use-unsaved-warning';

interface NameFormProps {
  label: string;
  hint?: string;
  autoComplete?: string;
  maxLength: number;
  saved: string;
  onSave: (name: string) => void;
}

/** One name with its own button. The button works only when the name has changed. */
export function NameForm({ label, hint, autoComplete, maxLength, saved, onSave }: NameFormProps) {
  const [name, setName] = useState(saved);
  const trimmed = name.trim();
  useUnsavedWarning(trimmed !== saved);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(trimmed);
      }}
      className="space-y-3"
    >
      <Field label={label} hint={hint}>
        <input
          required
          maxLength={maxLength}
          autoComplete={autoComplete}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={inputStyles}
        />
      </Field>
      <Button type="submit" size="sm" disabled={!trimmed || trimmed === saved}>
        Save name
      </Button>
    </form>
  );
}
