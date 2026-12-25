'use client';

import React from 'react';
import { ErrorMessage } from '@threebugs/ui';
import { useFormats, useMe } from '@/features/auth';
import { formatAmount } from '../format-amount';
import { useInvoicePdf, useInvoices } from '../hooks/use-billing';

/** The latest payments, each with its PDF. */
export function InvoiceList() {
  const { data: me } = useMe();
  const formats = useFormats();
  const { data, error, refetch } = useInvoices();
  const pdf = useInvoicePdf();

  return (
    <>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <ErrorMessage error={pdf.error} />
      {data?.length === 0 && <p className="text-sm text-text-muted">No invoices yet.</p>}
      <ul className="divide-y divide-line text-sm">
        {data?.map(({ id, number, createdAt, total, currency, status, hasPdf }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="font-medium">{number ?? 'Invoice'}</span>
            <span className="text-text-muted">{formats.date(createdAt)}</span>
            <span className="text-text-muted">{status === 'past_due' ? 'Not paid' : 'Paid'}</span>
            <span className="ml-auto">{formatAmount(total, currency, me?.organization?.locale)}</span>
            {hasPdf && (
              <button
                type="button"
                aria-label={`PDF of ${number ?? 'invoice'}`}
                disabled={pdf.isPending}
                onClick={() => pdf.mutate(id)}
                className="text-brand-orange hover:underline"
              >
                PDF
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
