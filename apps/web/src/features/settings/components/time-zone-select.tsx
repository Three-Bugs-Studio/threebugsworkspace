import React from 'react';
import { inputStyles } from '@threebugs/ui';

interface TimeZoneSelectProps {
  value: string | null;
  /** What happens when none is chosen. */
  emptyLabel: string;
  onChange: (value: string | null) => void;
}

export function TimeZoneSelect({ value, emptyLabel, onChange }: TimeZoneSelectProps) {
  // Browsers name some zones differently, so the saved one may be missing from the list.
  const zones = [...new Set([...(value ? [value] : []), ...Intl.supportedValuesOf('timeZone')])].sort();
  return (
    <select value={value ?? ''} onChange={(event) => onChange(event.target.value || null)} className={inputStyles}>
      <option value="">{emptyLabel}</option>
      {zones.map((zone) => (
        <option key={zone} value={zone}>
          {zone.replaceAll('_', ' ')}
        </option>
      ))}
    </select>
  );
}
