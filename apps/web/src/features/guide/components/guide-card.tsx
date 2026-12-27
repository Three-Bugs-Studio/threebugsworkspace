'use client';

import React from 'react';
import Link from 'next/link';
import { ProfileDto } from '@threebugs/types';
import { Button, buttonStyles, ErrorMessage } from '@threebugs/ui';
import { useGuide } from '../hooks';

/** Walks a new person through the pages. It stands beside the page and never blocks it. */
export function GuideCard({ me }: { me: ProfileDto }) {
  const { isOpen, step, number, count, back, next, finish } = useGuide(me);
  if (!isOpen) return null;

  return (
    // Room at the end of the page, so that everything can be scrolled out from under the card.
    <div className="h-56">
      <section
        aria-label="Guide"
        className="rise fixed inset-x-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 space-y-3 rounded-2xl border border-brand-orange/50 bg-bg-card p-4 shadow-2xl md:inset-x-auto md:bottom-6 md:right-6 md:w-96"
      >
        <div className="flex items-center justify-between gap-4 text-xs text-text-muted">
          <p>
            {number} of {count}
          </p>
          {next && (
            <Button type="button" variant="ghost" size="sm" isLoading={finish.isPending} onClick={() => finish.mutate()}>
              Skip the guide
            </Button>
          )}
        </div>
        <div aria-live="polite" className="space-y-1">
          <h2 className="font-semibold">{step.title}</h2>
          <p className="text-sm text-text-muted">{step.text}</p>
        </div>
        <ErrorMessage error={finish.error} />
        <div className="flex justify-between gap-3">
          {back && (
            <Link href={back} className={buttonStyles('secondary', 'sm')}>
              Back
            </Link>
          )}
          {next ? (
            <Link href={next} className={`${buttonStyles('primary', 'sm')} ml-auto`}>
              Next
            </Link>
          ) : (
            // Takes the place of "Next", so the keyboard goes on from here.
            <Button autoFocus type="button" size="sm" isLoading={finish.isPending} onClick={() => finish.mutate()}>
              Finish
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
