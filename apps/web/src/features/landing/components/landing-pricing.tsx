import React from 'react';
import Link from 'next/link';
import { CheckCircleIcon, InfinityIcon, MinusIcon } from '@phosphor-icons/react/ssr';
import { ALL_PLANS, Extra, Plan, PLANS } from '@threebugs/types';
import { buttonStyles, cn } from '@threebugs/ui';
import { formatLimit } from '@/features/billing/format-limit';
import { SectionLabel } from './section-label';

const TEXTS: Record<Plan, string> = {
  [Plan.FREE]: 'For your first clients.',
  [Plan.STARTER]: 'For small studios.',
  [Plan.PRO]: 'For busy studios.',
  [Plan.UNLIMITED]: 'For big studios.',
};

const everyPlan = ALL_PLANS.map(() => true);
/** Yes or no for each plan. */
const plansWith = (extra: Extra) => ALL_PLANS.map((plan) => PLANS[plan].extras.includes(extra));

/** The values are in the order of the plans. */
const GROUPS: { title: string; rows: { name: string; hint?: string; values: (string | boolean)[] }[] }[] = [
  {
    title: 'Room to work',
    rows: [
      { name: 'Projects at the same time', hint: 'Finished projects do not count.', values: ALL_PLANS.map((plan) => String(PLANS[plan].maxProjects ?? 'Unlimited')) },
      { name: 'Unlimited tasks', values: everyPlan },
      { name: 'Unlimited team members', values: everyPlan },
      { name: 'Unlimited clients', values: everyPlan },
    ],
  },
  {
    title: 'Every day',
    rows: [
      { name: 'Board, timeline and recurring tasks', values: everyPlan },
      { name: 'Client approvals', values: everyPlan },
      { name: 'Tickets with drawings, and ideas', values: everyPlan },
      { name: 'Team chat', values: everyPlan },
      { name: 'GitHub, Vercel and Netlify', values: everyPlan },
    ],
  },
  {
    title: 'For growing studios',
    rows: [
      { name: 'Analytics', hint: 'How long work takes, and where it waits.', values: plansWith(Extra.ANALYTICS) },
      { name: 'Slack messages', values: plansWith(Extra.SLACK) },
      { name: 'Audit log', hint: 'Who changed what, ready to export.', values: plansWith(Extra.AUDIT_LOG) },
      { name: 'Company login', hint: 'One login for all your tools (SAML).', values: plansWith(Extra.COMPANY_LOGIN) },
    ],
  },
];

/** One cell of the table: a text, or an icon for yes and no. */
function Value({ value }: { value: string | boolean }) {
  if (typeof value === 'string' && value !== 'Unlimited') return value;
  const Icon = value === 'Unlimited' ? InfinityIcon : value ? CheckCircleIcon : MinusIcon;
  return (
    <>
      <Icon aria-hidden className={cn('mx-auto h-5 w-5', value ? 'text-brand-orange' : 'text-text-muted')} />
      <span className="sr-only">{value === 'Unlimited' ? value : value ? 'Yes' : 'No'}</span>
    </>
  );
}

/** The plans on the homepage. Prices and limits come from the shared list. */
export function LandingPricing() {
  return (
    <section id="pricing" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 md:py-28">
        <SectionLabel>Pricing</SectionLabel>
        <h2 className="mt-6 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
          Free to use.
          <span className="block text-zinc-400">Pay when you grow.</span>
        </h2>
        <p className="mt-5 max-w-lg leading-relaxed text-text-muted">
          One price for the whole studio, however big your team is. You never pay for a client.
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ALL_PLANS.map((plan) => {
            const { name, price, maxProjects } = PLANS[plan];
            const isMain = plan === Plan.PRO;
            return (
              <article
                key={name}
                className={cn(
                  'flex flex-col rounded-2xl border p-6',
                  isMain ? 'border-transparent bg-text-light text-bg-dark shadow-2xl' : 'border-line bg-bg-card',
                )}
              >
                <div className="flex min-h-6 items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{name}</h3>
                  {plan !== Plan.FREE && (
                    <span className="whitespace-nowrap rounded-full bg-brand-orange px-2.5 py-1 text-xs font-semibold text-black">
                      Coming soon
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm opacity-75">{TEXTS[plan]}</p>
                <p className="mt-8">
                  <span className="text-5xl font-semibold tracking-tight">${price}</span>
                  <span className="text-sm opacity-75"> / month</span>
                </p>
                <p className="mb-6 mt-3 text-sm font-medium">{formatLimit(maxProjects)}</p>
                <Link href="/register" className={cn(buttonStyles(isMain ? 'primary' : 'secondary'), 'mt-auto')}>
                  Start free
                </Link>
              </article>
            );
          })}
        </div>

        <table className="mt-14 w-full table-fixed text-left">
          <caption className="sr-only">What each plan includes</caption>
          <thead>
            <tr className="text-[0.625rem] sm:text-sm">
              <th scope="col" className="w-[28%] sm:w-2/5">
                <span className="sr-only">Feature</span>
              </th>
              {ALL_PLANS.map((plan) => (
                <th key={plan} scope="col" className="text-center font-semibold">
                  {PLANS[plan].name}
                </th>
              ))}
            </tr>
          </thead>
          {GROUPS.map(({ title, rows }) => (
            <tbody key={title}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={ALL_PLANS.length + 1}
                  className="pb-3 pt-8 font-mono text-xs font-medium uppercase tracking-widest text-text-muted"
                >
                  {title}
                </th>
              </tr>
              {rows.map(({ name, hint, values }) => (
                <tr key={name} className="border-t border-line">
                  <th scope="row" className="py-4 text-sm font-medium">
                    {name}
                    {hint && <span className="mt-0.5 block text-xs font-normal text-text-muted">{hint}</span>}
                  </th>
                  {values.map((value, index) => (
                    <td key={ALL_PLANS[index]} className="py-4 text-center text-sm">
                      <Value value={value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p className="mt-8 border-t border-line pt-6 text-sm text-text-muted">
          The paid plans are not open yet. Until then, everything is free, without a project limit. Prices are in US dollars, plus tax if your country has one. Later you can get your
          money back within 14 days: <Link href="/refunds" className="underline underline-offset-4 hover:text-text-light">how refunds work</Link>.
        </p>
      </div>
    </section>
  );
}
