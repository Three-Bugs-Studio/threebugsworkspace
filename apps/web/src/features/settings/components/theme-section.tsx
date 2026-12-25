'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { Field, inputStyles } from '@threebugs/ui';
import { Section } from './section';

export function ThemeSection() {
  const { theme, setTheme } = useTheme();

  return (
    <Section title="Appearance">
      <Field label="Theme on this device">
        <select value={theme} onChange={(event) => setTheme(event.target.value)} className={inputStyles}>
          <option value="dark">Dark</option>
          <option value="light">Light</option>
          <option value="system">Same as this device</option>
        </select>
      </Field>
    </Section>
  );
}
