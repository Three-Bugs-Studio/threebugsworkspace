'use client';

import React, { useState } from 'react';
import { Button, Field, inputStyles } from '@threebugs/ui';

/** Shows what a code changes, before anything is paid. An empty field takes the code away again. */
export function CouponField({ onApply }: { onApply: (code?: string) => void }) {
  const [code, setCode] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply(code.trim() || undefined);
      }}
      className="flex items-end gap-3"
    >
      <div className="min-w-0 flex-1">
        <Field label="Coupon code">
          <input
            value={code}
            maxLength={100}
            autoComplete="off"
            onChange={(event) => setCode(event.target.value)}
            className={inputStyles}
          />
        </Field>
      </div>
      <Button type="submit" variant="secondary">
        Apply
      </Button>
    </form>
  );
}
