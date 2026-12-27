import React from 'react';
import Link from 'next/link';
import { buttonStyles } from '@threebugs/ui';
import { FIRST_STEP } from '@/features/guide';
import { Section } from './section';

/** Starts the guide for new people from the beginning. */
export function GuideSection() {
  return (
    <Section title="First steps">
      <p className="text-sm text-text-muted">A short walk through every page, as on your first day.</p>
      <Link href={FIRST_STEP} className={buttonStyles('secondary', 'sm')}>
        Show the guide again
      </Link>
    </Section>
  );
}
