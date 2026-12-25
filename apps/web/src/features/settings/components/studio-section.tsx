'use client';

import React from 'react';
import { LOCALES, OrganizationSettingsDto } from '@threebugs/types';
import { ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { useUpdateOrganization } from '../hooks/use-settings';
import { Section } from './section';
import { TimeZoneSelect } from './time-zone-select';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'VND', 'JPY', 'AUD', 'CAD', 'SGD', 'CHF'];
const regions = new Intl.DisplayNames('en', { type: 'region' });
const currencies = new Intl.DisplayNames('en', { type: 'currency' });

export function StudioSection({ settings }: { settings: OrganizationSettingsDto }) {
  const update = useUpdateOrganization();
  const formats = useFormats();

  return (
    <Section title="Studio">
      <p className="text-sm text-text-muted">
        For everyone in the studio. Example: {formats.dateTime(new Date())}, {formats.money(1234.5)}
      </p>
      <ErrorMessage error={update.error} />
      <Field label="Date and number format">
        <select
          value={settings.locale}
          onChange={(event) => update.mutate({ locale: event.target.value })}
          className={inputStyles}
        >
          {LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {regions.of(locale.slice(3))}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Currency">
        <select
          value={settings.currency}
          onChange={(event) => update.mutate({ currency: event.target.value })}
          className={inputStyles}
        >
          {[...new Set([...CURRENCIES, settings.currency])].map((currency) => (
            <option key={currency} value={currency}>
              {currencies.of(currency)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Time zone">
        <TimeZoneSelect
          value={settings.timezone}
          emptyLabel="Time zone of each device"
          onChange={(timezone) => update.mutate({ timezone })}
        />
      </Field>
      <Field label="The week starts on">
        <select
          value={settings.weekStartsOn}
          onChange={(event) => update.mutate({ weekStartsOn: Number(event.target.value) })}
          className={inputStyles}
        >
          <option value={1}>Monday</option>
          <option value={0}>Sunday</option>
        </select>
      </Field>
    </Section>
  );
}
