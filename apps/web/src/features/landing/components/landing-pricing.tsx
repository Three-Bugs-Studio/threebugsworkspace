import React from 'react';
import Link from 'next/link';
import { CheckCircleIcon, MinusIcon } from '@phosphor-icons/react/ssr';
import { buttonStyles, cn } from '@threebugs/ui';
import { SectionLabel } from './section-label';

const PLANS = [
  { name: 'Free', text: 'For small studios and first clients.', price: '$0', unit: 'for as long as you like' },
  {
    name: 'Pro',
    text: 'For studios with more going on.',
    price: '$8',
    unit: 'per team member, per month',
  },
];

/** The last two values are Free and Pro. A yes or no becomes an icon. */
const GROUPS: { title: string; rows: [name: string, hint: string, free: string | boolean, pro: string | boolean][] }[] = [
  {
    title: 'Room to work',
    rows: [
      ['Projects at the same time', 'Finished projects do not count.', '3', 'Unlimited'],
      ['Tasks', '', 'Unlimited', 'Unlimited'],
      ['Team members', '', 'Unlimited', 'Unlimited'],
      ['Clients', 'You never pay for a client.', 'Unlimited', 'Unlimited'],
    ],
  },
  {
    title: 'Every day',
    rows: [
      ['Board, timeline and recurring tasks', '', true, true],
      ['Client approvals', '', true, true],
      ['Tickets with drawings, and ideas', '', true, true],
      ['Team chat', '', true, true],
      ['GitHub, Vercel and Netlify', '', true, true],
    ],
  },
  {
    title: 'For bigger studios',
    rows: [
      ['Analytics', 'How long work takes, and where it waits.', false, true],
      ['Slack messages', '', false, true],
      ['Audit log', 'Who changed what, ready to export.', false, true],
      ['Company login', 'One login for all your tools (SAML).', false, true],
    ],
  },
];

const column = 'py-4 pl-3 text-sm md:pl-10';

function Value({ value }: { value: string | boolean }) {
  if (typeof value === 'string') return value;
  const Icon = value ? CheckCircleIcon : MinusIcon;
  return (
    <>
      <Icon aria-hidden className={cn('h-5 w-5', value ? 'text-brand-orange' : 'text-text-muted')} />
      <span className="sr-only">{value ? 'Yes' : 'No'}</span>
    </>
  );
}

export function LandingPricing() {
  return (
    <section id="pricing" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 md:py-28">
        <div className="grid items-end gap-y-4 md:grid-cols-[minmax(0,4fr)_minmax(0,3fr)_minmax(0,3fr)]">
          <div className="mb-6 self-start md:mb-0">
            <SectionLabel>Pricing</SectionLabel>
            <h2 className="mt-6 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              Free to use.
              <span className="block text-zinc-400">Pay when you grow.</span>
            </h2>
            <p className="mt-5 max-w-sm leading-relaxed text-text-muted">
              Run real projects with real clients for free. Pro is for studios with many projects at once.
            </p>
          </div>
          {PLANS.map(({ name, text, price, unit }) => {
            const isPro = name === 'Pro';
            return (
              <article
                key={name}
                className={cn(
                  'flex h-full flex-col rounded-2xl border p-6 md:ml-4',
                  isPro ? 'border-transparent bg-text-light text-bg-dark shadow-2xl' : 'border-line bg-bg-card',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{name}</h3>
                  {isPro && (
                    <span className="rounded-full bg-brand-orange px-2.5 py-1 text-xs font-semibold text-black">Coming soon</span>
                  )}
                </div>
                <p className="mt-1 text-sm opacity-75">{text}</p>
                <p className="mb-6 mt-auto pt-8">
                  <span className="block text-5xl font-semibold tracking-tight">{price}</span>
                  <span className="mt-1 block text-sm opacity-75">{unit}</span>
                </p>
                <Link href="/register" className={buttonStyles(isPro ? 'primary' : 'secondary')}>
                  Start free
                </Link>
              </article>
            );
          })}
        </div>

        <table className="mt-10 w-full table-fixed text-left">
          <caption className="sr-only">What each plan includes</caption>
          <colgroup>
            <col className="w-[46%] md:w-2/5" />
            <col />
            <col />
          </colgroup>
          {/* On a wide page the cards above name the columns. */}
          <thead className="md:sr-only">
            <tr className="text-sm">
              <th scope="col">
                <span className="sr-only">Feature</span>
              </th>
              <th scope="col" className="pl-3 font-semibold">Free</th>
              <th scope="col" className="pl-3 font-semibold">Pro</th>
            </tr>
          </thead>
          {GROUPS.map(({ title, rows }) => (
            <tbody key={title}>
              <tr>
                <th scope="colgroup" colSpan={3} className="pb-3 pt-8 font-mono text-xs font-medium uppercase tracking-widest text-text-muted">
                  {title}
                </th>
              </tr>
              {rows.map(([name, hint, free, pro]) => (
                <tr key={name} className="border-t border-line">
                  <th scope="row" className="py-4 text-sm font-medium">
                    {name}
                    {hint && <span className="mt-0.5 block text-xs font-normal text-text-muted">{hint}</span>}
                  </th>
                  <td className={cn(column, 'text-text-muted')}>
                    <Value value={free} />
                  </td>
                  <td className={column}>
                    <Value value={pro} />
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p className="mt-8 border-t border-line pt-6 text-sm text-text-muted">
          Pro is not open yet. Until then, everything is free, without a project limit. Later you can get your
          money back within 14 days: <Link href="/refunds" className="underline underline-offset-4 hover:text-text-light">how refunds work</Link>.
        </p>
      </div>
    </section>
  );
}
