'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button, EmptyState } from '@threebugs/ui';
import { reportError } from '@/lib/monitoring';

interface BrokenPageProps {
  error: Error;
  /** Draws the page again. */
  reset: () => void;
}

/** What a visitor sees when a page breaks, instead of an empty one. */
export function BrokenPage({ error, reset }: BrokenPageProps) {
  useEffect(() => reportError(error), [error]);

  return (
    <main role="alert" className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col justify-center px-4 py-12">
      <EmptyState title="This page stopped working" text="Your saved work is safe. Try again, or go back to the start page.">
        <div className="flex flex-wrap justify-center gap-3">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <Link href="/" className="inline-flex items-center px-3 text-sm underline underline-offset-4">
            Start page
          </Link>
        </div>
      </EmptyState>
    </main>
  );
}
