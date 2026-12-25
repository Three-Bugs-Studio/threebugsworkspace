'use client';

import React, { useState } from 'react';
import { PaidPlan, Plan, PLANS } from '@threebugs/types';
import { Button, ErrorMessage, Loading, toast } from '@threebugs/ui';
import { useAddCoupon, useChangePlan, useCheckout, usePreview } from '../hooks/use-billing';
import { Amounts } from './amounts';
import { CouponField } from './coupon-field';

interface PlanPriceProps {
  plan: PaidPlan;
  current: Plan;
  /** A running subscription changes without a new checkout. */
  isSubscribed: boolean;
  onDone: () => void;
}

/** The exact price of a plan, and the button that pays it. For the current plan: the next invoice. */
export function PlanPrice({ plan, current, isSubscribed, onDone }: PlanPriceProps) {
  const [coupon, setCoupon] = useState<string>();
  const { data: amounts, error, isPlaceholderData } = usePreview({ plan, coupon });
  const checkout = useCheckout();
  const change = useChangePlan();
  const add = useAddCoupon();
  const { name } = PLANS[plan];
  const isChange = isSubscribed && plan !== current;
  // Nobody pays an amount that is still loading or was refused.
  const isReady = Boolean(amounts) && !isPlaceholderData && !error;

  const handleChange = () =>
    change.mutate(plan, {
      onSuccess: () => {
        toast(`Your studio is on the ${name} plan`);
        onDone();
      },
    });
  const handleCoupon = () =>
    add.mutate(coupon!, {
      onSuccess: () => {
        toast('The coupon is saved');
        setCoupon(undefined);
      },
    });

  return (
    <div className="space-y-4">
      {!error && (amounts ? <Amounts amounts={amounts} isSubscribed={isSubscribed} /> : <Loading />)}
      {!isChange && <CouponField onApply={setCoupon} />}
      <ErrorMessage error={error ?? checkout.error ?? change.error ?? add.error} />
      {isChange ? (
        <Button type="button" isLoading={change.isPending} disabled={!isReady} onClick={handleChange}>
          Change to {name}
        </Button>
      ) : isSubscribed ? (
        coupon && (
          <Button type="button" isLoading={add.isPending} disabled={!isReady} onClick={handleCoupon}>
            Use coupon
          </Button>
        )
      ) : (
        <Button
          type="button"
          isLoading={checkout.isPending}
          disabled={!isReady}
          onClick={() => checkout.mutate({ plan, coupon })}
        >
          Go to payment
        </Button>
      )}
    </div>
  );
}
