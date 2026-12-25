'use client';

import React, { useState } from 'react';
import { Extra } from '@threebugs/types';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useHasExtra } from '@/features/auth';
import { UpgradeNotice } from '@/features/billing';
import { useDeleteSlack, useSaveSlack, useSlack } from '../hooks/use-integrations';
import { Section } from './section';

/** Connects one Slack channel. Without the plan, a saved connection waits and can only be removed. */
export function SlackSection() {
  const hasSlack = useHasExtra(Extra.SLACK);
  const { data, error, refetch } = useSlack();
  const save = useSaveSlack();
  const remove = useDeleteSlack();
  const [url, setUrl] = useState('');
  const connection = data?.connection;
  const isBusy = save.isPending || remove.isPending;
  const disconnect = connection && (
    <Button type="button" variant="danger" isLoading={remove.isPending} disabled={isBusy} onClick={() => remove.mutate(undefined)}>
      Disconnect
    </Button>
  );

  if (!hasSlack) {
    return (
      <Section title="Slack">
        <UpgradeNotice
          extra={Extra.SLACK}
          text={connection ? 'Your connection is saved and sends nothing for now.' : 'New tasks and completed projects, in your channel.'}
        />
        <ErrorMessage error={remove.error} />
        {disconnect}
      </Section>
    );
  }

  return (
    <Section title="Slack">
      <p className="text-sm text-text-muted">
        Posts new tasks and completed projects of the whole studio, also internal ones, to one Slack channel.
      </p>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {connection?.isActive && (
        <p role="status" className="text-sm text-emerald-300">Connected. New messages go to your channel.</p>
      )}
      {connection && !connection.isActive && (
        <div role="alert" className="space-y-3 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          <p>Switched off after three failures in a row ({connection.lastError}).</p>
          <Button type="button" size="sm" variant="secondary" disabled={isBusy} onClick={() => save.mutate(undefined)}>
            Try again
          </Button>
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(url.trim(), { onSuccess: () => setUrl('') });
        }}
        className="space-y-4"
      >
        <Field label={connection ? 'New webhook address' : 'Webhook address'}>
          <input
            type="password"
            required
            autoComplete="off"
            value={url}
            placeholder="https://hooks.slack.com/services/…"
            onChange={(event) => setUrl(event.target.value)}
            className={inputStyles}
          />
        </Field>
        <p className="text-xs text-text-muted">
          In Slack, create an app with Incoming Webhooks, choose the channel and copy the address. Saving sends a first
          message.
        </p>
        <ErrorMessage error={save.error ?? remove.error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" isLoading={save.isPending} disabled={isBusy}>
            {connection ? 'Change' : 'Connect'}
          </Button>
          {disconnect}
        </div>
      </form>
    </Section>
  );
}
