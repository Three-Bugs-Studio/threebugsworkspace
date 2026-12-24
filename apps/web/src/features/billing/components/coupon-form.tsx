'use client';

import React, { useState } from 'react';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useMe } from '@/features/auth';
import { formatAmount } from '../format-amount';
import { useAddCoupon, useCheckout, usePreview } from '../hooks/use-billing';

/** Shows what a code changes before anything is paid. */
export function CouponForm({ isSubscribed }: { isSubscribed: boolean }) {
  const { data: me } = useMe();
  const [code, setCode] = useState('');
  const preview = usePreview();
  const checkout = useCheckout();
  const add = useAddCoupon();
  const coupon = code.trim() || undefined;
  // An amount for another code would be wrong.
  const amounts = preview.data && preview.variables === coupon ? preview.data : undefined;
  const isBusy = preview.isPending || checkout.isPending || add.isPending;
  const money = (amount: number) => formatAmount(amount, amounts!.currency, me?.organization?.locale);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        add.reset();
        preview.mutate(coupon);
      }}
      className="space-y-4"
    >
      <Field label="Coupon code">
        <input
          value={code}
          maxLength={100}
          required={isSubscribed}
          autoComplete="off"
          onChange={(event) => setCode(event.target.value)}
          className={inputStyles}
        />
      </Field>
      <ErrorMessage error={preview.error ?? checkout.error ?? add.error} />
      {amounts && (
        <dl role="status" className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
          <dt>Seats</dt>
          <dd className="text-right">{money(amounts.subtotal)}</dd>
          {amounts.discount > 0 && (
            <>
              <dt>Discount</dt>
              <dd className="text-right text-emerald-300">-{money(amounts.discount)}</dd>
            </>
          )}
          {amounts.tax > 0 && (
            <>
              <dt>Tax</dt>
              <dd className="text-right">{money(amounts.tax)}</dd>
            </>
          )}
          <dt className="font-semibold">{isSubscribed ? 'Next invoice' : 'Total'}</dt>
          <dd className="text-right font-semibold">{money(amounts.total)}</dd>
        </dl>
      )}
      {add.isSuccess && (
        <p role="status" className="text-sm text-emerald-300">
          The coupon is saved.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary" disabled={isBusy}>
          Show price
        </Button>
        {isSubscribed ? (
          amounts && (
            <Button type="button" disabled={isBusy} onClick={() => add.mutate(coupon!)}>
              Use coupon
            </Button>
          )
        ) : (
          <Button type="button" disabled={isBusy} onClick={() => checkout.mutate(coupon)}>
            {checkout.isPending ? 'Opening…' : 'Subscribe'}
          </Button>
        )}
      </div>
    </form>
  );
}
