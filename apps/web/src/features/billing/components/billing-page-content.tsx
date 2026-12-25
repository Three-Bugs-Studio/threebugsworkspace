'use client';

import React, { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BillingDto } from '@threebugs/types';
import { Button, ErrorMessage, Loading } from '@threebugs/ui';
import { useCanManagePeople, useFormats, useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { formatAmount } from '../format-amount';
import { useBilling, useInvoices, usePortal } from '../hooks/use-billing';
import { CouponForm } from './coupon-form';

const STATUS: Record<string, string> = {
  active: 'Active',
  trialing: 'Trial',
  past_due: 'Payment failed, Stripe will try again',
  unpaid: 'Not paid',
  paused: 'Paused',
  canceled: 'Cancelled',
};
const RUNNING = ['active', 'trialing', 'past_due', 'unpaid', 'paused'];
const box = 'space-y-4 rounded-lg border border-line bg-bg-card p-4 sm:p-6';

export function BillingPageContent({ isPaid }: { isPaid: boolean }) {
  const canManage = useCanManagePeople();
  const { data: billing, error, isPending, refetch } = useBilling(isPaid);

  return (
    <>
      <PageHeader label="Studio" title="Billing" />
      {!canManage ? (
        <p className="text-text-muted">Only owners and admins can see this page.</p>
      ) : billing ? (
        <Billing billing={billing} isPaid={isPaid} />
      ) : isPending ? (
        <Loading />
      ) : (
        <ErrorMessage error={error} onRetry={() => refetch()} />
      )}
    </>
  );
}

function Billing({ billing, isPaid }: { billing: BillingDto; isPaid: boolean }) {
  const { data: me } = useMe();
  const formats = useFormats();
  const queryClient = useQueryClient();
  const portal = usePortal();
  const invoices = useInvoices(billing.isEnabled);
  const isRunning = RUNNING.includes(billing.status ?? '');

  // The app frame opens or closes with it.
  useEffect(() => {
    if (me && me.isSuspended !== billing.isSuspended) void queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [me, billing.isSuspended, queryClient]);

  if (!billing.isEnabled) {
    return <p className="text-text-muted">Billing is not set up on this server. Everything is free to use.</p>;
  }
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <section aria-label="Subscription" className={box}>
        <h2 className="text-lg font-semibold">Subscription</h2>
        {billing.isSuspended && (
          <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            The last payment failed, so the studio is closed for now. Nothing is deleted. It opens again as soon as you
            pay.
          </p>
        )}
        {isPaid && billing.status !== 'active' && (
          <p role="status" className="text-sm text-text-muted">Waiting for Stripe to confirm the payment…</p>
        )}
        <p className="text-sm">
          Status: <strong>{billing.status ? (STATUS[billing.status] ?? billing.status) : 'No subscription'}</strong>
        </p>
        <p className="text-sm text-text-muted">
          {billing.seats} {billing.seats === 1 ? 'seat' : 'seats'}: everyone on the team. Clients are free. When people
          join or leave, you pay only for the part of the month.
        </p>
        <CouponForm isSubscribed={isRunning} />
        {billing.status && (
          <div className="border-t border-line pt-4">
            <Button type="button" variant="secondary" disabled={portal.isPending} onClick={() => portal.mutate()}>
              {portal.isPending ? 'Opening…' : 'Payment settings'}
            </Button>
            <p className="mt-2 text-xs text-text-muted">Change the card or cancel on the page of Stripe.</p>
            <ErrorMessage error={portal.error} />
          </div>
        )}
      </section>

      <div className="space-y-6">
        <section aria-label="Invoices" className={box}>
          <h2 className="text-lg font-semibold">Invoices</h2>
          <ErrorMessage error={invoices.error} onRetry={() => invoices.refetch()} />
          {invoices.data?.length === 0 && <p className="text-sm text-text-muted">No invoices yet.</p>}
          <ul className="divide-y divide-line text-sm">
            {invoices.data?.map(({ id, number, createdAt, total, currency, status, pdfUrl }) => (
              <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="font-medium">{number ?? 'Invoice'}</span>
                <span className="text-text-muted">{formats.date(createdAt)}</span>
                <span className="text-text-muted">{status}</span>
                <span className="ml-auto">{formatAmount(total, currency, me?.organization?.locale)}</span>
                {pdfUrl && (
                  <a href={pdfUrl} aria-label={`PDF of ${number}`} className="text-brand-orange hover:underline">
                    PDF
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
        {billing.reports.length > 0 && (
          <section aria-label="Seat reports" className={box}>
            <h2 className="text-lg font-semibold">Seat reports</h2>
            <p className="text-sm text-text-muted">Sent to Stripe once a day. The last 30 days.</p>
            <ul className="max-h-60 overflow-y-auto text-sm">
              {billing.reports.map(({ day, seats }) => (
                <li key={day} className="flex justify-between py-1">
                  <span>{formats.day(day)}</span>
                  <span>{seats}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
