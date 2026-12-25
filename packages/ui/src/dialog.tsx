'use client';

import * as React from 'react';
import { buttonStyles, cn } from './button';

interface DialogProps {
  title: string;
  onClose: () => void;
  /** For content that needs more room than a form. */
  isWide?: boolean;
  children: React.ReactNode;
}

/** Open while mounted. The native element keeps focus inside and returns it on close. */
export function Dialog({ title, onClose, isWide, children }: DialogProps) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();

  // A layout effect closes it while it is still in the page, otherwise the focus is lost.
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The close button comes first, but people open a form to fill it in. Not a later form, which would scroll past the start.
    dialog?.querySelector('form')?.querySelector<HTMLElement>(':is(input, textarea, select):enabled')?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={cn(
        'm-auto w-[calc(100%-1rem)] max-w-lg overflow-hidden rounded-xl border border-line bg-bg-card text-text-light shadow-2xl backdrop:bg-black/70 sm:w-[calc(100%-2rem)]',
        isWide && 'max-w-3xl',
      )}
    >
      <div className="flex max-h-[calc(100dvh-1rem)] flex-col sm:max-h-[calc(100dvh-4rem)]">
        <div className="flex items-center justify-between gap-4 border-b border-line py-3 pl-4 pr-3 sm:pl-6 sm:pr-4">
          <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">
            {title}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose} className={cn(buttonStyles('ghost', 'sm'), 'w-10 px-0 sm:w-9')}>
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </div>
        {/* Only the content scrolls, so the title and the way out stay in view. */}
        <div className="overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </dialog>
  );
}
