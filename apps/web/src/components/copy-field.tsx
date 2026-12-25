'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon } from '@phosphor-icons/react/ssr';
import { buttonStyles, cn, Field, inputStyles } from '@threebugs/ui';

/** A value to take somewhere else. */
export function CopyField({ label, value }: { label: string; value: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
    } catch {
      // The browser said no, so select it to copy by hand.
      input.current?.select();
    }
  };

  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <Field label={label}>
          <input
            ref={input}
            readOnly
            value={value}
            onFocus={(event) => event.target.select()}
            className={inputStyles}
          />
        </Field>
      </div>
      <button
        type="button"
        aria-label={`Copy ${label}`}
        onClick={handleCopy}
        className={cn(buttonStyles('secondary'), 'w-11 px-0 sm:w-10')}
      >
        {isCopied ? (
          <CheckIcon key="done" weight="bold" aria-hidden className="swap h-5 w-5 text-emerald-300" />
        ) : (
          <CopyIcon key="copy" weight="duotone" aria-hidden className="swap h-5 w-5" />
        )}
      </button>
      <span role="status" className="sr-only">
        {isCopied && 'Copied'}
      </span>
    </div>
  );
}
