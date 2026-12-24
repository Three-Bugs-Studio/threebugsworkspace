'use client';

import React, { useState } from 'react';
import { CONNECTION_PROVIDERS, ConnectionDto, ConnectionProvider } from '@threebugs/types';
import { Button, Dialog, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useConnections, useDeleteConnection, useSaveConnection } from '../hooks/use-connections';

const TEXTS: Record<ConnectionProvider, { name: string; use: string; steps: string }> = {
  GITHUB: {
    name: 'GitHub',
    use: 'Write TASK-12 in a commit or pull request to link it. "Fixes TASK-12" on the main branch finishes the task. New issues become internal tasks.',
    steps:
      'On GitHub, open Settings, Webhooks, Add webhook. Choose application/json and these events: pushes, issues, issue comments, pull requests, pull request review comments.',
  },
  VERCEL: {
    name: 'Vercel',
    use: 'Shows in a task when its work is building, online or failed. The commit or branch must mention TASK-12.',
    steps:
      'On Vercel, open the team settings, Webhooks. Choose the events Deployment Created, Succeeded and Error. Then paste the secret that Vercel shows.',
  },
  NETLIFY: {
    name: 'Netlify',
    use: 'Shows in a task when its work is building, online or failed. The commit or branch must mention TASK-12.',
    steps:
      'On Netlify, open Notifications, Deploy notifications, HTTP POST request. Add one each for deploy started, succeeded and failed.',
  },
};

export function ConnectionsDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const { data, error, refetch } = useConnections(projectId);
  return (
    <Dialog title="Connections" onClose={onClose} isWide>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <div className="space-y-6">
        {data &&
          CONNECTION_PROVIDERS.map((provider) => (
            <Connection
              key={provider}
              projectId={projectId}
              provider={provider}
              connection={data.find((row) => row.provider === provider)}
            />
          ))}
      </div>
      <div className="mt-6 flex justify-end">
        <Button type="button" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}

const CopyField = ({ label, value }: { label: string; value: string }) => (
  <Field label={label}>
    <input readOnly value={value} onFocus={(event) => event.target.select()} className={inputStyles} />
  </Field>
);

interface ConnectionProps {
  projectId: string;
  provider: ConnectionProvider;
  connection?: ConnectionDto;
}

function Connection({ projectId, provider, connection }: ConnectionProps) {
  const { name, use, steps } = TEXTS[provider];
  const save = useSaveConnection(projectId, provider);
  const remove = useDeleteConnection(projectId, provider);
  const [repository, setRepository] = useState(connection?.repository ?? '');
  const [token, setToken] = useState('');
  const [secret, setSecret] = useState('');
  const isBusy = save.isPending || remove.isPending;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const data = {
      repository: repository.trim() || undefined,
      token: token.trim() || undefined,
      secret: secret.trim() || undefined,
    };
    save.mutate(data, {
      onSuccess: () => {
        setToken('');
        setSecret('');
      },
    });
  };
  const handleDelete = () => {
    if (window.confirm(`Disconnect ${name}? Its events will no longer arrive.`)) {
      remove.mutate(undefined, { onSuccess: () => save.reset() });
    }
  };

  return (
    <section aria-label={name} className="space-y-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <h3 className="flex items-center gap-3 font-semibold">
        {name}
        {connection && <span className="font-mono text-xs uppercase text-emerald-300">Connected</span>}
      </h3>
      <p className="text-sm text-text-muted">{use}</p>
      <form onSubmit={handleSubmit} className="space-y-3">
        {provider === 'GITHUB' && (
          <>
            <Field label="Repository">
              <input
                required
                value={repository}
                placeholder="studio/website"
                onChange={(event) => setRepository(event.target.value)}
                className={inputStyles}
              />
            </Field>
            <Field label="Token to send comments (optional)">
              <input
                type="password"
                autoComplete="off"
                value={token}
                placeholder={connection?.hasToken ? 'Saved. Enter a new one to change it.' : ''}
                onChange={(event) => setToken(event.target.value)}
                className={inputStyles}
              />
            </Field>
            <p className="text-xs text-text-muted">
              With a token that may write issues, comments of the team on a linked task also appear on GitHub, for
              everyone who can see the repository. Comments of clients never do.
            </p>
          </>
        )}
        {connection && (
          <>
            <CopyField label="Webhook address" value={connection.hookUrl} />
            {save.data?.secret && (
              <>
                <CopyField label="Secret" value={save.data.secret} />
                <p className="text-xs text-amber-300">Copy the secret now. It is not shown again.</p>
              </>
            )}
            <p className="text-xs text-text-muted">{steps}</p>
          </>
        )}
        {provider === 'VERCEL' && connection && (
          <Field label="Secret from Vercel">
            <input
              type="password"
              autoComplete="off"
              required
              minLength={16}
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              className={inputStyles}
            />
          </Field>
        )}
        <ErrorMessage error={save.error ?? remove.error} />
        <div className="flex gap-3">
          {(!connection || provider !== 'NETLIFY') && (
            <Button type="submit" size="sm" disabled={isBusy}>
              {connection ? 'Save' : `Connect ${name}`}
            </Button>
          )}
          {connection && (
            <Button type="button" variant="danger" size="sm" disabled={isBusy} onClick={handleDelete}>
              Disconnect
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
