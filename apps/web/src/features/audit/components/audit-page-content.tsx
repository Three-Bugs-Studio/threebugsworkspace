'use client';

import React, { useState } from 'react';
import { AuditLogDto, Extra } from '@threebugs/types';
import { Button, EmptyState, ErrorMessage, Field, inputStyles, Loading } from '@threebugs/ui';
import { useFormats, useHasExtra } from '@/features/auth';
import { UpgradeNotice } from '@/features/billing';
import { useMembers } from '@/features/people';
import { PageHeader } from '@/features/shell';
import { useAuditLogs, useExportAuditLogs } from '../hooks/use-audit-logs';

const EMPTY = { from: '', to: '', actorId: '', action: '' };

/** "updateTask" becomes "Update task". */
const describeAction = (action: string) => {
  const words = action.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The start of a day in the viewer's time zone. */
const startOfDay = (day: string, offset = 0) => {
  if (!day) return undefined;
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + offset);
  return date.toISOString();
};

const showValue = (value: unknown) =>
  value === undefined || value === null || value === '' ? 'nothing' : typeof value === 'string' ? value : JSON.stringify(value);

function Changes({ changes }: Pick<AuditLogDto, 'changes'>) {
  const fields = Object.entries(changes);
  if (fields.length === 0) return null;
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer rounded-md py-3 text-text-muted sm:py-1.5">
        {fields.length} {fields.length === 1 ? 'field' : 'fields'}
      </summary>
      <dl className="mt-2 space-y-1">
        {fields.map(([field, { from, to }]) => (
          <div key={field} className="break-words">
            <dt className="inline font-mono text-text-muted">{field}: </dt>
            <dd className="inline">
              {showValue(from)} → {showValue(to)}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** The audit log, for studios whose plan includes it. */
export function AuditPageContent() {
  if (useHasExtra(Extra.AUDIT_LOG)) return <AuditLog />;
  return (
    <>
      <PageHeader label="Studio" title="Audit log" />
      <UpgradeNotice extra={Extra.AUDIT_LOG} text="Changes are recorded on every plan, so you can read them later." />
    </>
  );
}

/** The entries with their filters, and the download. */
function AuditLog() {
  const formats = useFormats();
  const [values, setValues] = useState(EMPTY);
  const filter = {
    from: startOfDay(values.from),
    // The last day counts too.
    to: startOfDay(values.to, 1),
    actorId: values.actorId || undefined,
    action: values.action || undefined,
  };
  const { data, error, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useAuditLogs(filter);
  const members = useMembers();
  const download = useExportAuditLogs();
  const entries = data?.pages.flatMap((page) => page.data) ?? [];

  const bind = (name: keyof typeof EMPTY) => ({
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });

  return (
    <>
      <PageHeader label="Studio" title="Audit log" description="Who logged in and who changed what in your studio. Nobody can edit it. Entries are deleted after 12 months, and the address of a person who deletes their account is erased.">
        <Button type="button" variant="secondary" isLoading={download.isPending} onClick={() => download.mutate(filter)}>
          Download CSV
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Field label="From">
          <input type="date" max={values.to || undefined} {...bind('from')} />
        </Field>
        <Field label="To">
          <input type="date" min={values.from || undefined} {...bind('to')} />
        </Field>
        <Field label="Person">
          <select {...bind('actorId')}>
            <option value="">Everyone</option>
            {members.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Action">
          <select {...bind('action')}>
            <option value="">Every action</option>
            {data?.pages[0].actions.map((action) => (
              <option key={action} value={action}>
                {describeAction(action)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="space-y-4">
        <ErrorMessage error={error} onRetry={() => refetch()} />
        <ErrorMessage error={download.error ?? members.error} />
        {isPending && <Loading />}
        {data && entries.length === 0 && <EmptyState title="Nothing matches" text="Choose other dates, another person or every action." />}
        {entries.length > 0 && (
          <ul aria-label="Entries" className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg-card">
            {entries.map((entry) => (
              <li key={entry.id} className="p-4 sm:px-6">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <p className="min-w-0 break-words text-sm">
                    <span className="font-medium">{describeAction(entry.action)}</span>{' '}
                    <span className="text-text-muted">
                      {/* Whoever tried is unknown. The address only says which account it was. */}
                      {entry.action === 'failedLogin' ? 'to the account of' : 'by'} {entry.actorEmail}
                    </span>
                  </p>
                  <p className="text-xs text-text-muted">{formats.dateTime(entry.createdAt)}</p>
                </div>
                <p className="mt-1 break-all font-mono text-xs text-text-muted">
                  {entry.method} {entry.path} {entry.ip && `from ${entry.ip}`}
                </p>
                <Changes changes={entry.changes} />
              </li>
            ))}
          </ul>
        )}
        {hasNextPage && (
          <Button type="button" variant="secondary" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
            Show more
          </Button>
        )}
      </div>
    </>
  );
}
