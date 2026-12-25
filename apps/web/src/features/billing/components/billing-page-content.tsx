'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BillingDto, PaidPlan, Plan, PLANS } from '@threebugs/types';
import { Button, ErrorMessage, Loading } from '@threebugs/ui';
import { useCanManagePeople, useMe } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useBilling, usePortal } from '../hooks/use-billing';
import { InvoiceList } from './invoice-list';
import { PlanCards } from './plan-cards';
import { PlanPrice } from './plan-price';

const STATUS: Record<string, string> = {
  active: 'Active',
  trialing: 'Trial',
  past_due: 'Payment failed, Paddle will try again',
  paused: 'Paused',
  canceled: 'Cancelled',
};
const RUNNING = ['active', 'trialing', 'past_due'];
const box = 'space-y-4 rounded-lg border border-line bg-bg-card p-4 sm:p-6';

/** The billing page, for owners and admins. */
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

/** The plan of the studio, the other plans, and the invoices. */
function Billing({ billing, isPaid }: { billing: BillingDto; isPaid: boolean }) {
  const { plan, status, openProjects, isEnabled } = billing;
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const portal = usePortal();
  const [chosen, setChosen] = useState<PaidPlan>();
  const price = useRef<HTMLElement>(null);
  const isRunning = RUNNING.includes(status ?? '');
  // Without a choice, a running subscription shows its own next invoice.
  const priced = chosen ?? (isRunning && plan !== Plan.FREE ? plan : undefined);

  // After a payment the rest of the app must learn about the new plan too.
  useEffect(() => {
    if (me && me.plan !== plan) void queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [me, plan, queryClient]);

  // On a phone the price opens far below the button.
  useEffect(() => {
    if (chosen) price.current?.scrollIntoView({ block: 'center' });
  }, [chosen]);

  if (!isEnabled) {
    return <p className="text-text-muted">Billing is not set up on this server. Everything is free to use.</p>;
  }
  const { name, maxProjects } = PLANS[plan];
  return (
    <div className="space-y-6">
      <section aria-label="Your plan" className={box}>
        <h2 className="text-lg font-semibold">{name} plan</h2>
        {isPaid && status !== 'active' && (
          <p role="status" className="text-sm text-text-muted">Waiting for Paddle to confirm the payment…</p>
        )}
        <p className="text-sm">
          Open projects: <strong>{maxProjects === null ? openProjects : `${openProjects} of ${maxProjects}`}</strong>
        </p>
        <p className="text-sm text-text-muted">
          {maxProjects !== null && openProjects > maxProjects
            ? 'You keep all your projects. New ones need a bigger plan, or fewer open projects.'
            : 'Completed and archived projects do not count. Team members and clients are always free.'}
        </p>
        {status && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
            <p>
              Subscription: <strong>{STATUS[status] ?? status}</strong>
            </p>
            <Button type="button" variant="secondary" isLoading={portal.isPending} onClick={() => portal.mutate()}>
              Payment settings
            </Button>
            <p className="text-xs text-text-muted">
              Change the card or cancel at Paddle. After cancelling, the plan stays until the end of the paid month.
            </p>
          </div>
        )}
        <ErrorMessage error={portal.error} />
      </section>

      <PlanCards current={plan} chosen={chosen} onChoose={setChosen} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {priced && (
          <section ref={price} aria-label="Price" className={box}>
            <h2 className="text-lg font-semibold">
              {priced === plan ? 'Next invoice' : `${PLANS[priced].name} plan`}
            </h2>
            <PlanPrice
              // Another plan starts without the coupon and the errors of the last one.
              key={priced}
              plan={priced}
              current={plan}
              isSubscribed={isRunning}
              onDone={() => setChosen(undefined)}
            />
          </section>
        )}
        <section aria-label="Invoices" className={box}>
          <h2 className="text-lg font-semibold">Invoices</h2>
          <InvoiceList />
        </section>
      </div>
    </div>
  );
}
