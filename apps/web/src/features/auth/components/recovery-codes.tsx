'use client';

import React from 'react';
import { Button, toast } from '@threebugs/ui';

/** Shown one time, right after turning on two-factor login. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast('Copied');
    } catch {
      toast('Your browser does not allow this. Select the codes by hand.');
    }
  };

  return (
    <div className="space-y-4">
      <p role="status" className="text-sm">
        Two-factor login is on. Save these recovery codes now, for example in your password manager. You cannot see them
        again.
      </p>
      <p className="text-sm text-text-muted">
        Without your phone, each of them lets you in once. Whoever has them and your password can log in as you.
      </p>
      <ul
        aria-label="Recovery codes"
        className="grid gap-x-6 gap-y-2 rounded-md border border-line bg-bg-dark p-4 font-mono text-sm sm:grid-cols-2"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" onClick={handleCopy}>
          Copy all
        </Button>
        <Button type="button" onClick={onDone}>
          I saved them
        </Button>
      </div>
    </div>
  );
}
