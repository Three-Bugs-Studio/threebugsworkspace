'use client';

import * as React from 'react';
import { cn } from './button';

let show: ((text: string) => void) | undefined;

/** A short message that something worked. Errors stay next to what failed. */
export const toast = (text: string) => show?.(text);

// The installed React types do not know it yet.
const popover = { popover: 'manual' } as object;

export function Toaster() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [message, setMessage] = React.useState({ id: 0, text: '' });
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    ref.current?.showPopover();
    show = (text) => {
      // Opened again, it lies above a dialog that opened after it.
      ref.current?.hidePopover();
      ref.current?.showPopover();
      setMessage(({ id }) => ({ id: id + 1, text }));
      setIsOpen(true);
    };
    return () => {
      show = undefined;
    };
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => setIsOpen(false), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <div
      ref={ref}
      {...popover}
      role="status"
      className="pointer-events-none inset-x-4 bottom-24 top-auto mx-auto my-0 w-fit max-w-sm overflow-visible bg-transparent p-0 text-text-light md:bottom-6"
    >
      {message.text && (
        <p
          key={message.id}
          className={cn(
            'toast flex items-center gap-3 rounded-lg border border-line bg-bg-card px-4 py-3 text-sm font-medium shadow-2xl',
            !isOpen && 'invisible opacity-0 motion-safe:translate-y-2',
          )}
        >
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            className="h-4 w-4 shrink-0 text-emerald-300"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 10.5l4 4 8-9" />
          </svg>
          {message.text}
        </p>
      )}
    </div>
  );
}
