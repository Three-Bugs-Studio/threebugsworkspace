'use client';

import * as React from 'react';
import { buttonStyles, cn } from './button';
import { confirm } from './confirm';
import { canMove } from './motion';

interface DialogProps {
  title: string;
  /** Read aloud together with the title. */
  description?: string;
  onClose: () => void;
  /** For content that needs more room than a form. */
  isWide?: boolean;
  children: React.ReactNode;
}

type FormField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const valueOf = (field: FormField) => (field.type === 'checkbox' ? (field as HTMLInputElement).checked : field.value);

/** For a button inside a dialog. Asks first when something typed is not saved, like the X and Escape do. */
export const closeDialog = (event: React.MouseEvent<HTMLElement>) =>
  event.currentTarget.closest('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));

/** Open while mounted. The native element keeps focus inside and returns it on close. */
export function Dialog({ title, description, onClose, isWide, children }: DialogProps) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const content = React.useRef<HTMLDivElement>(null);
  // What each field held before the person changed it.
  const before = React.useRef(new Map<FormField, string | boolean>());
  const titleId = React.useId();
  const descriptionId = React.useId();

  // A layout effect closes it while it is still in the page, otherwise the focus is lost.
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The close button comes first, but people open a form to fill it in. Not a later form, which would scroll past the start.
    dialog?.querySelector('form')?.querySelector<HTMLElement>(':is(input, textarea, select):enabled')?.focus();
    return () => {
      const body = content.current;
      const scrollTop = body?.scrollTop ?? 0;
      dialog?.close();
      // After React has taken it out of the page, it comes back for a moment to fade away.
      queueMicrotask(() => {
        if (!dialog || dialog.isConnected || !canMove()) return;
        dialog.inert = true;
        dialog.setAttribute('open', '');
        Object.assign(dialog.style, {
          position: 'fixed',
          inset: '0',
          zIndex: '50',
          animation: 'none',
          boxShadow: '0 0 0 100vmax rgb(0 0 0 / 0.7)',
        });
        document.body.append(dialog);
        if (body) body.scrollTop = scrollTop;
        dialog.animate([{}, { opacity: 0, scale: 0.97 }], {
          duration: 130,
          easing: 'ease-in',
          fill: 'forwards',
        });
        setTimeout(() => dialog.remove(), 130);
      });
    };
  }, []);

  const handleFocus = ({ target }: React.FocusEvent) => {
    // A color is quick to choose again.
    if (target.matches('input:not([type=color]), textarea, select') && !before.current.has(target as FormField)) {
      before.current.set(target as FormField, valueOf(target as FormField));
    }
  };
  // A field that stays in the page after it was saved names the saved value in data-saved.
  const isUnsaved = () =>
    [...before.current].some(
      ([field, value]) => field.isConnected && valueOf(field) !== (field.dataset.saved ?? value),
    );
  const handleCancel = async (event: React.SyntheticEvent) => {
    event.preventDefault();
    if (
      isUnsaved() &&
      !(await confirm({
        title: 'Discard your changes?',
        text: 'What you entered is not saved yet.',
        action: 'Discard',
        cancel: 'Keep editing',
      }))
    ) {
      // A browser may close a dialog on the second Escape in a row, whatever the page says.
      if (ref.current?.isConnected && !ref.current.open) ref.current.showModal();
      return;
    }
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onFocus={handleFocus}
      onCancel={handleCancel}
      className={cn(
        'dialog m-auto w-[calc(100%-1rem)] max-w-lg overflow-hidden rounded-xl border border-line bg-bg-card text-text-light shadow-2xl backdrop:bg-black/70 sm:w-[calc(100%-2rem)]',
        isWide && 'max-w-3xl',
      )}
    >
      <div className="flex max-h-[calc(100dvh-1rem)] flex-col sm:max-h-[calc(100dvh-4rem)]">
        <div className="flex items-center justify-between gap-4 border-b border-line py-3 pl-4 pr-3 sm:pl-6 sm:pr-4">
          <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={closeDialog}
            className={cn(buttonStyles('ghost', 'sm'), 'w-10 px-0 sm:w-9')}
          >
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            >
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </div>
        {/* Only the content scrolls, so the title and the way out stay in view. */}
        <div ref={content} className="overflow-y-auto p-4 sm:p-6">
          {description && (
            <p id={descriptionId} className="mb-6 break-words text-sm text-text-muted">
              {description}
            </p>
          )}
          {children}
        </div>
      </div>
    </dialog>
  );
}
