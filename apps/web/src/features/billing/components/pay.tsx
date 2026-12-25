'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';

interface Paddle {
  Environment: { set: (name: 'sandbox') => void };
  Initialize: (options: { token: string; eventCallback: (event: { name?: string }) => void }) => void;
}

const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;

/** Paddle finds the payment in the address and opens its checkout over this page. */
export function Pay({ hasPayment }: { hasPayment: boolean }) {
  const [hasFailed, setHasFailed] = useState(false);

  const open = () => {
    const { Paddle } = window as unknown as { Paddle: Paddle };
    if (token!.startsWith('test_')) Paddle.Environment.set('sandbox');
    Paddle.Initialize({
      token: token!,
      eventCallback: ({ name }) => {
        if (name === 'checkout.completed') window.location.assign('/billing?paid=1');
        if (name === 'checkout.closed') window.location.assign('/billing');
      },
    });
  };

  return (
    <>
      {token && hasPayment && !hasFailed ? (
        <>
          <p role="status">Opening the secure checkout of Paddle…</p>
          <Script src="https://cdn.paddle.com/paddle/v2/paddle.js" onLoad={open} onError={() => setHasFailed(true)} />
        </>
      ) : (
        <p role="alert">
          {hasFailed ? 'The checkout did not load. Check your connection and try again.' : 'There is nothing to pay here.'}
        </p>
      )}
      <Link href="/billing" className="mt-6 inline-block py-2.5 text-brand-orange hover:underline">
        Back to billing
      </Link>
    </>
  );
}
