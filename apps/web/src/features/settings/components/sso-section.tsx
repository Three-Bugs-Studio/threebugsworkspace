'use client';

import React, { useState } from 'react';
import { SsoDto, SsoInput } from '@threebugs/types';
import { Button, checkboxStyles, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useDeleteSso, useSaveSso, useSso } from '../hooks/use-integrations';
import { Section } from './section';

const EMPTY: SsoInput = {
  entryPoint: '',
  issuer: '',
  certificate: '',
  groupAttribute: 'groups',
  adminGroup: '',
  memberGroup: '',
  sessionHours: 12,
  isRequired: false,
};

export function SsoSection() {
  const { data, error, refetch } = useSso();
  return (
    <Section title="Company login">
      <p className="text-sm text-text-muted">
        Lets your team log in with the account of your company, such as Okta, Microsoft Entra ID or Google Workspace
        (SAML).
      </p>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {data && <SsoForm sso={data} />}
    </Section>
  );
}

const CopyField = ({ label, value }: { label: string; value: string }) => (
  <Field label={label}>
    <input readOnly value={value} onFocus={(event) => event.target.select()} className={inputStyles} />
  </Field>
);

function SsoForm({ sso: { connection, loginUrl, callbackUrl } }: { sso: SsoDto }) {
  const save = useSaveSso();
  const remove = useDeleteSso();
  const [values, setValues] = useState(connection ?? EMPTY);
  const isBusy = save.isPending || remove.isPending;

  const bind = (name: Exclude<keyof SsoInput, 'sessionHours' | 'isRequired'>) => ({
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });
  const handleDelete = () => {
    if (window.confirm('Remove the company login? People without a password must reset it to get back in.')) {
      remove.mutate(undefined, { onSuccess: () => setValues(EMPTY) });
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(values);
      }}
      className="space-y-4"
    >
      <p className="text-sm font-medium">1. Enter these at your identity provider</p>
      <CopyField label="Callback address (ACS URL)" value={callbackUrl} />
      <CopyField label="Entity ID (audience)" value={loginUrl} />

      <p className="text-sm font-medium">2. Enter what it gives you</p>
      <Field label="Login address (SSO URL)">
        <input type="url" pattern="https://.*" title="An address that starts with https://" required {...bind('entryPoint')} />
      </Field>
      <Field label="Entity ID of the provider (issuer)">
        <input required {...bind('issuer')} />
      </Field>
      <Field label="Certificate (X.509)">
        <textarea required rows={4} spellCheck={false} {...bind('certificate')} />
      </Field>

      <p className="text-sm font-medium">3. Choose who gets in</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Group for members">
          <input placeholder="Everyone" {...bind('memberGroup')} />
        </Field>
        <Field label="Group for admins">
          <input placeholder="Nobody" {...bind('adminGroup')} />
        </Field>
        <Field label="Attribute with the groups">
          <input required {...bind('groupAttribute')} />
        </Field>
        <Field label="Log in again after (hours)">
          <input
            type="number"
            required
            min={1}
            max={168}
            value={values.sessionHours || ''}
            onChange={(event) => setValues((current) => ({ ...current, sessionHours: event.target.valueAsNumber || 0 }))}
            className={inputStyles}
          />
        </Field>
      </div>
      <p className="text-xs text-text-muted">
        With a group, the roles of admins and members follow the directory at every login. Owners and clients keep
        their role.
      </p>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={values.isRequired}
          onChange={(event) => setValues((current) => ({ ...current, isRequired: event.target.checked }))}
          className={checkboxStyles}
        />
        Admins and members must use the company login. Owners can still use their password. Test the login before you
        switch this on.
      </label>

      <ErrorMessage error={save.error ?? remove.error} />
      {save.isSuccess && (
        <p role="status" className="text-sm text-emerald-300">
          Saved.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isBusy}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        {connection && (
          <Button type="button" variant="danger" disabled={isBusy} onClick={handleDelete}>
            Remove
          </Button>
        )}
      </div>
      {connection && <CopyField label="Login link for your team" value={loginUrl} />}
    </form>
  );
}
