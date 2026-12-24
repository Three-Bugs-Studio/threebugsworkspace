'use client';

import * as React from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Open while mounted. The native element keeps focus inside and returns it on close. */
export function Dialog({ title, onClose, children }: DialogProps) {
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
      className="corner-brackets m-auto w-[calc(100%-2rem)] max-w-md border border-line bg-bg-card p-6 text-text-light backdrop:bg-black/70"
    >
      <h2 id={titleId} className="mb-5 text-xl font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
