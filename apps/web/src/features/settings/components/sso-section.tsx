'use client';

import React, { useState } from 'react';
import { Extra, SsoDto, SsoInput } from '@threebugs/types';
import { Button, confirm, ErrorMessage, Field, inputStyles, switchStyles, toast } from '@threebugs/ui';
import { CopyField } from '@/components/copy-field';
import { useHasExtra } from '@/features/auth';
import { UpgradeNotice } from '@/features/billing';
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

/** The login with the account of a company. Without the plan, a saved one still works and can be removed. */
export function SsoSection() {
  const hasCompanyLogin = useHasExtra(Extra.COMPANY_LOGIN);
  const { data, error, refetch } = useSso();
  return (
    <Section title="Company login">
      <p className="text-sm text-text-muted">
        Lets your team log in with the account of your company, such as Okta, Microsoft Entra ID or Google Workspace
        (SAML).
      </p>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {!hasCompanyLogin && (
        <UpgradeNotice
          extra={Extra.COMPANY_LOGIN}
          text={data?.connection ? 'Your team can still log in with it. You can remove it, but not change it.' : undefined}
        />
      )}
      {data && (hasCompanyLogin ? <SsoForm sso={data} /> : data.connection && <SsoRemoveButton />)}
    </Section>
  );
}

/** Asks first, because some people then have no way to log in. */
function SsoRemoveButton({ onRemoved }: { onRemoved?: () => void }) {
  const remove = useDeleteSso();
  const handleDelete = async () => {
    if (await confirm({ title: 'Remove the company login?', text: 'People without a password must reset it to get back in.', action: 'Remove' })) {
      remove.mutate(undefined, { onSuccess: onRemoved });
    }
  };
  return (
    <>
      <Button type="button" variant="danger" isLoading={remove.isPending} onClick={handleDelete}>
        Remove
      </Button>
      <ErrorMessage error={remove.error} />
    </>
  );
}

/** The settings that both sides need to know about each other. */
function SsoForm({ sso: { connection, loginUrl, callbackUrl } }: { sso: SsoDto }) {
  const save = useSaveSso();
  const [values, setValues] = useState(connection ?? EMPTY);

  const bind = (name: Exclude<keyof SsoInput, 'sessionHours' | 'isRequired'>) => ({
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(values, { onSuccess: () => toast('Company login saved') });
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
          role="switch"
          checked={values.isRequired}
          onChange={(event) => setValues((current) => ({ ...current, isRequired: event.target.checked }))}
          className={switchStyles}
        />
        Admins and members must use the company login. Owners can still use their password. Test the login before you
        switch this on.
      </label>

      <ErrorMessage error={save.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={save.isPending}>
          Save
        </Button>
        {connection && <SsoRemoveButton onRemoved={() => setValues(EMPTY)} />}
      </div>
      {connection && <CopyField label="Login link for your team" value={loginUrl} />}
    </form>
  );
}
