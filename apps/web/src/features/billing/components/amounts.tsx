'use client';

import React from 'react';
import { BillingPreviewDto } from '@threebugs/types';
import { useMe } from '@/features/auth';
import { formatAmount } from '../format-amount';

/** What is paid now, and what the next invoices cost. */
export function Amounts({ amounts, isSubscribed }: { amounts: BillingPreviewDto; isSubscribed: boolean }) {
  const { data: me } = useMe();
  const { currency, subtotal, discount, tax, total, change } = amounts;
  const money = (amount: number) => formatAmount(amount, currency, me?.organization?.locale);
  const rows = [
    { label: 'Plan', amount: money(subtotal) },
    ...(discount > 0 ? [{ label: 'Discount', amount: `-${money(discount)}` }] : []),
    ...(tax > 0 ? [{ label: 'Tax', amount: money(tax) }] : []),
  ];

  return (
    <div role="status" className="space-y-3 text-sm">
      {change && (
        <p>
          {change.isCharge ? (
            <>
              You pay <strong>{money(change.amount)}</strong> now, for the rest of this month. The plan starts right
              away.
            </>
          ) : (
            <>
              The plan starts right away. You already paid <strong>{money(change.amount)}</strong> more than it costs,
              which counts towards the next invoice.
            </>
          )}
        </p>
      )}
      <dl className="grid grid-cols-[1fr_auto] gap-y-1">
        {rows.map(({ label, amount }) => (
          <React.Fragment key={label}>
            <dt>{label}</dt>
            <dd className="text-right">{amount}</dd>
          </React.Fragment>
        ))}
        <dt className="font-semibold">{isSubscribed ? 'Next invoice' : 'Total per month'}</dt>
        <dd className="text-right font-semibold">{money(total)}</dd>
      </dl>
      {!isSubscribed && (
        <p className="text-xs text-text-muted">The checkout adds the tax of your country, if there is any.</p>
      )}
    </div>
  );
}
