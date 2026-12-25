'use client';

import React, { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { dayIn } from '@threebugs/utils';
import { Extra } from '@threebugs/types';
import { cn, ErrorMessage, Field, inputStyles, Loading } from '@threebugs/ui';
import { useCanEdit, useFormats, useHasExtra, useMe } from '@/features/auth';
import { UpgradeNotice } from '@/features/billing';
import { useProjects } from '@/features/projects';
import { PageHeader } from '@/features/shell';
import { useTeam } from '@/features/tickets';
import { api } from '@/lib/api';
import { DayChart } from './day-chart';

const DAY = 24 * 60 * 60 * 1000;
const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

/** The analytics page, for the team of a studio whose plan includes it. */
export function AnalyticsPageContent() {
  const isTeam = useCanEdit();
  const hasAnalytics = useHasExtra(Extra.ANALYTICS);

  if (!isTeam) {
    return <p className="text-text-muted">Only the studio can see this page.</p>;
  }
  return (
    <>
      <PageHeader label="Studio" title="Analytics" />
      {hasAnalytics ? (
        <Analytics />
      ) : (
        <UpgradeNotice extra={Extra.ANALYTICS} text="It shows how long work takes, and where it waits." />
      )}
    </>
  );
}

/** The filters, the numbers and the charts. */
function Analytics() {
  const { data: me } = useMe();
  const formats = useFormats();
  const team = useTeam(true);
  // shortcut: offers the 100 newest projects, add a search when a studio has more.
  const projects = useProjects({ limit: 100 });
  const [today] = useState(() => dayIn(new Date(), me?.organization?.timezone ?? undefined));
  const [preset, setPreset] = useState('30');
  const [range, setRange] = useState({ from: addDays(today, -29), to: today });
  const [projectId, setProjectId] = useState('');
  const [memberId, setMemberId] = useState('');
  const filter = { ...range, projectId: projectId || undefined, memberId: memberId || undefined };
  const { data, error, isPending, isPlaceholderData, refetch } = useQuery({
    queryKey: ['analytics', filter],
    queryFn: () => api.analytics(filter),
    // An empty date field is not a range yet.
    enabled: Boolean(range.from && range.to),
    placeholderData: keepPreviousData,
  });

  const handlePreset = (value: string) => {
    setPreset(value);
    if (value !== 'custom') setRange({ from: addDays(today, 1 - Number(value)), to: today });
  };
  const open = data?.days.reduce((latest, day) => day.open ?? latest, 0) ?? 0;
  const cycle = data?.averageCycleDays;

  return (
    <>
      <div className="mb-6 grid gap-4 sm:flex sm:flex-wrap sm:items-end">
        <Field label="Period">
          <select value={preset} onChange={(event) => handlePreset(event.target.value)} className={inputStyles}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="custom">Own dates</option>
          </select>
        </Field>
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="From">
              <input
                type="date"
                max={range.to}
                value={range.from}
                onChange={({ target }) => setRange((current) => ({ ...current, from: target.value }))}
                className={inputStyles}
              />
            </Field>
            <Field label="To">
              <input
                type="date"
                min={range.from}
                value={range.to}
                onChange={({ target }) => setRange((current) => ({ ...current, to: target.value }))}
                className={inputStyles}
              />
            </Field>
          </div>
        )}
        <Field label="Project">
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className={inputStyles}>
            <option value="">All projects</option>
            {projects.data?.data.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Person">
          <select value={memberId} onChange={(event) => setMemberId(event.target.value)} className={inputStyles}>
            <option value="">Everyone</option>
            {team.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <ErrorMessage error={error} onRetry={() => refetch()} />
      {isPending && <Loading />}
      {data && !error && (
        <div className={cn('space-y-6', isPlaceholderData && 'opacity-60')}>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Tile label="Completed tasks" value={String(data.completed)} />
            <Tile label="Open tasks at the end" value={String(open)} />
            <Tile
              label="Average time from start to done"
              value={cycle === null || cycle === undefined ? '–' : cycle < 1 ? 'Under 1 day' : `${cycle.toFixed(1)} days`}
            />
          </dl>
          <div className="grid gap-6 xl:grid-cols-2">
            <DayChart
              title="Completed tasks"
              description="Tasks moved to Done on each day."
              days={data.days}
              kind="completed"
            />
            <DayChart
              title="Burn-down"
              description="Tasks still open, against what would be open if every task was done on its due date. Tasks without a due date stay in the plan."
              days={data.days}
              kind="open"
            />
          </div>
          <details className="rounded-lg border border-line bg-bg-card p-4 sm:p-6">
            <summary className="cursor-pointer rounded-md py-2.5 text-sm font-semibold">Show the numbers as a table</summary>
            <div className="mt-4 max-h-96 overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-text-muted">
                  <tr>
                    {['Day', 'Completed', 'Open', 'Planned'].map((name) => (
                      <th key={name} scope="col" className="py-2 pr-4 font-normal">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.days.map((day) => (
                    <tr key={day.date} className="border-t border-line">
                      <th scope="row" className="py-2 pr-4 font-normal">
                        {formats.day(day.date)}
                      </th>
                      <td className="py-2 pr-4">{day.completed}</td>
                      <td className="py-2 pr-4">{day.open ?? '–'}</td>
                      <td className="py-2 pr-4">{day.planned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-bg-card p-4 sm:p-6">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold">{value}</dd>
    </div>
  );
}
