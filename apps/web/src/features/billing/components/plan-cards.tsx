import React from 'react';
import { ALL_PLANS, EXTRA_NAMES, PaidPlan, Plan, PLANS } from '@threebugs/types';
import { Button, cn } from '@threebugs/ui';
import { formatLimit } from '../format-limit';

interface PlanCardsProps {
  current: Plan;
  /** The plan whose price is shown below. */
  chosen?: PaidPlan;
  onChoose: (plan: PaidPlan) => void;
}

/** The four plans side by side. Choosing one only shows its price, nothing is paid yet. */
export function PlanCards({ current, chosen, onChoose }: PlanCardsProps) {
  return (
    <ul aria-label="Plans" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {ALL_PLANS.map((plan) => {
        const { name, price, maxProjects, extras } = PLANS[plan];
        const isCurrent = plan === current;
        return (
          <li
            key={plan}
            className={cn(
              'flex flex-col rounded-lg border bg-bg-card p-4 sm:p-6',
              plan === chosen ? 'border-brand-orange' : 'border-line',
            )}
          >
            <div className="flex min-h-6 items-center justify-between gap-2">
              <h3 className="font-semibold">{name}</h3>
              {isCurrent && (
                <span className="rounded-full bg-brand-orange px-2.5 py-0.5 text-xs font-semibold text-black">
                  Your plan
                </span>
              )}
            </div>
            <p className="mt-3">
              <span className="text-3xl font-semibold">${price}</span>
              <span className="text-sm text-text-muted"> / month</span>
            </p>
            <ul className="mb-6 mt-4 space-y-1 text-sm text-text-muted">
              <li>{formatLimit(maxProjects)}</li>
              {extras.map((extra) => (
                <li key={extra}>{EXTRA_NAMES[extra]}</li>
              ))}
            </ul>
            {plan !== Plan.FREE && !isCurrent && (
              <Button
                type="button"
                variant="secondary"
                aria-label={`Choose ${name}`}
                aria-pressed={plan === chosen}
                className="mt-auto"
                onClick={() => onChoose(plan)}
              >
                Choose
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
