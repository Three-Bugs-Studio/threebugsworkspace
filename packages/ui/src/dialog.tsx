'use client';

import * as React from 'react';
import { cn } from './button';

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
        'corner-brackets m-auto w-[calc(100%-2rem)] max-w-md overflow-visible border border-line bg-bg-card text-text-light backdrop:bg-black/70',
        isWide && 'max-w-2xl',
      )}
    >
      {/* Scrolls inside, so that the corners stay in place. */}
      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <h2 id={titleId} className="mb-5 text-xl font-bold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
