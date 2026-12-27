'use client';

import React, { useState } from 'react';
import { ProfileDto, SESSION_DAYS, SessionDays, StudioPoliciesDto } from '@threebugs/types';
import { Button, ErrorMessage, Field, inputStyles, switchStyles, toast } from '@threebugs/ui';
import { usePolicies, useSavePolicies } from '../hooks/use-policies';
import { useUnsavedWarning } from '../hooks/use-unsaved-warning';
import { Section } from './section';

const toList = (text: string) => text.split(/[\s,;]+/).map((domain) => domain.toLowerCase()).filter(Boolean);
const toText = (domains: string[]) => domains.join(', ');
const domainOf = (email: string) => email.slice(email.lastIndexOf('@') + 1).toLowerCase();

/** The rules that an owner sets for the team. */
export function SecuritySection({ me }: { me: ProfileDto }) {
  const { data, error, refetch } = usePolicies();
  return (
    <Section title="Security">
      <p className="text-sm text-text-muted">Rules for your team. They do not count for clients.</p>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {data && <SecurityForm saved={data} me={me} />}
    </Section>
  );
}

/** All rules are saved together. */
function SecurityForm({ saved, me }: { saved: StudioPoliciesDto; me: ProfileDto }) {
  const save = useSavePolicies();
  const [sessionDays, setSessionDays] = useState(saved.sessionDays);
  const [text, setText] = useState(toText(saved.emailDomains));
  const [requireTwoFactor, setRequireTwoFactor] = useState(saved.requireTwoFactor);
  const ownDomain = domainOf(me.email);
  const emailDomains = toList(text);
  const isChanged =
    sessionDays !== saved.sessionDays ||
    toText(emailDomains) !== toText(saved.emailDomains) ||
    requireTwoFactor !== saved.requireTwoFactor;
  useUnsavedWarning(isChanged);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate(
      { sessionDays, emailDomains, requireTwoFactor },
      {
        onSuccess: (policies) => {
          setText(toText(policies.emailDomains));
          toast('Security rules saved');
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Log in again after" hint="Also for people who use the app every day. Who is logged in now gets the full time from today.">
        <select
          value={sessionDays ?? ''}
          onChange={(event) => setSessionDays(event.target.value ? (Number(event.target.value) as SessionDays) : null)}
          className={inputStyles}
        >
          <option value="">Only after a week without a visit</option>
          {SESSION_DAYS.map((days) => (
            <option key={days} value={days}>
              {days === 1 ? '1 day' : `${days} days`}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Who can join the team" hint="The part after the @, with commas between several. Leave it empty to allow every address. People who are in the team stay.">
        <input
          placeholder="Any address"
          autoCapitalize="none"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={inputStyles}
        />
      </Field>
      {emailDomains.length > 0 && !emailDomains.includes(ownDomain) && (
        <p role="status" className="text-sm text-text-muted">
          Your own address ends with {ownDomain}, which is not in the list. You stay in the team, but others with such an
          address cannot join.
        </p>
      )}
      {/* During an update the old API can still answer. It does not know this rule. */}
      {saved.requireTwoFactor !== undefined && (
        <TwoFactorRule isOn={requireTwoFactor} canTurnOn={me.twoFactor?.isOn} onChange={setRequireTwoFactor} />
      )}
      <ErrorMessage error={save.error} />
      <Button type="submit" size="sm" disabled={!isChanged} isLoading={save.isPending}>
        Save rules
      </Button>
    </form>
  );
}

interface TwoFactorRuleProps {
  isOn: boolean;
  /** Only an owner who uses it can demand it from others. */
  canTurnOn: boolean;
  onChange: (isOn: boolean) => void;
}

function TwoFactorRule({ isOn, canTurnOn, onChange }: TwoFactorRuleProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm">
      <span>
        Everyone needs two-factor login
        <span className="block text-xs text-text-muted">
          {canTurnOn || isOn
            ? 'After at most 15 minutes, people without it only see the page to turn it on. Company logins are not asked.'
            : 'Turn it on for your own account first, under Account.'}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={isOn}
        disabled={!canTurnOn && !isOn}
        onChange={(event) => onChange(event.target.checked)}
        className={switchStyles}
      />
    </label>
  );
}
