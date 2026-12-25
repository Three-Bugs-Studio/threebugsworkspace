import React from 'react';
import Link from 'next/link';
import { CheckCircleIcon, InfinityIcon, MinusIcon } from '@phosphor-icons/react/ssr';
import { buttonStyles, cn } from '@threebugs/ui';
import { SectionLabel } from './section-label';

const PLANS = [
  { name: 'Free', price: '$0', projects: '3 projects', text: 'For your first clients.' },
  { name: 'Starter', price: '$8', projects: '10 projects', text: 'For small studios.' },
  { name: 'Pro', price: '$16', projects: '30 projects', text: 'For busy studios.' },
  { name: 'Unlimited', price: '$50', projects: 'Unlimited projects', text: 'For big studios.' },
];

/** The values are in the order of the plans. */
const GROUPS: { title: string; rows: { name: string; hint?: string; values: (string | boolean)[] }[] }[] = [
  {
    title: 'Room to work',
    rows: [
      { name: 'Projects at the same time', hint: 'Finished projects do not count.', values: ['3', '10', '30', 'Unlimited'] },
      { name: 'Unlimited tasks', values: [true, true, true, true] },
      { name: 'Unlimited team members', values: [true, true, true, true] },
      { name: 'Unlimited clients', values: [true, true, true, true] },
    ],
  },
  {
    title: 'Every day',
    rows: [
      { name: 'Board, timeline and recurring tasks', values: [true, true, true, true] },
      { name: 'Client approvals', values: [true, true, true, true] },
      { name: 'Tickets with drawings, and ideas', values: [true, true, true, true] },
      { name: 'Team chat', values: [true, true, true, true] },
      { name: 'GitHub, Vercel and Netlify', values: [true, true, true, true] },
    ],
  },
  {
    title: 'For growing studios',
    rows: [
      { name: 'Analytics', hint: 'How long work takes, and where it waits.', values: [false, true, true, true] },
      { name: 'Slack messages', values: [false, true, true, true] },
      { name: 'Audit log', hint: 'Who changed what, ready to export.', values: [false, false, true, true] },
      { name: 'Company login', hint: 'One login for all your tools (SAML).', values: [false, false, false, true] },
    ],
  },
];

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
          {PLANS.map(({ name, price, projects, text }) => {
            const isMain = name === 'Pro';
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
                  {name !== 'Free' && (
                    <span className="whitespace-nowrap rounded-full bg-brand-orange px-2.5 py-1 text-xs font-semibold text-black">
                      Coming soon
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm opacity-75">{text}</p>
                <p className="mt-8">
                  <span className="text-5xl font-semibold tracking-tight">{price}</span>
                  <span className="text-sm opacity-75"> / month</span>
                </p>
                <p className="mb-6 mt-3 text-sm font-medium">{projects}</p>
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
              {PLANS.map(({ name }) => (
                <th key={name} scope="col" className="text-center font-semibold">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          {GROUPS.map(({ title, rows }) => (
            <tbody key={title}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={PLANS.length + 1}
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
                    <td key={PLANS[index].name} className="py-4 text-center text-sm">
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
