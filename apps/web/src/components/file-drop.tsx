'use client';

import React, { useEffect, useState } from 'react';
import { ImageIcon } from '@phosphor-icons/react/ssr';
import { cn } from '@threebugs/ui';

interface FileDropProps {
  label: string;
  onFile: (file: File) => void;
  className?: string;
}

/** Takes a picture that is dropped here or chosen from the device. */
export function FileDrop({ label, onFile, className }: FileDropProps) {
  const [isOver, setIsOver] = useState(false);

  // A picture dropped next to the field would open in the tab, and everything typed would be lost.
  useEffect(() => {
    const stop = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  return (
    <label
      onDragOver={() => setIsOver(true)}
      onDragLeave={() => setIsOver(false)}
      onDrop={(event) => {
        setIsOver(false);
        if (event.dataTransfer.files[0]) onFile(event.dataTransfer.files[0]);
      }}
      className={cn(
        'flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-field px-4 py-2 text-sm font-medium transition hover:border-text-muted hover:bg-white/5 focus-within:border-brand-orange focus-within:ring-1 focus-within:ring-brand-orange',
        isOver && 'border-brand-orange bg-brand-orange/10 motion-safe:scale-[1.02]',
        className,
      )}
    >
      <ImageIcon
        weight="duotone"
        aria-hidden
        className={cn(
          'h-5 w-5 shrink-0 motion-safe:transition-transform',
          isOver && 'text-brand-orange motion-safe:-translate-y-0.5 motion-safe:scale-115',
        )}
      />
      {isOver ? 'Drop it here' : label}
      <input
        type="file"
        accept="image/*"
        onChange={({ target }) => {
          if (target.files?.[0]) onFile(target.files[0]);
          // Lets the same file be chosen again after an error.
          target.value = '';
        }}
        className="sr-only"
      />
    </label>
  );
}
