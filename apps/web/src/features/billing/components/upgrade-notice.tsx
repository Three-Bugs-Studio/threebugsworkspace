'use client';

import React from 'react';
import Link from 'next/link';
import { Extra, EXTRA_NAMES, PLANS, planWith } from '@threebugs/types';
import { buttonStyles, EmptyState } from '@threebugs/ui';
import { useCanManagePeople } from '@/features/auth';

/** Shown instead of an extra that the plan of the studio does not include. */
export function UpgradeNotice({ extra, text }: { extra: Extra; text?: string }) {
  const canManage = useCanManagePeople();
  const title = `${EXTRA_NAMES[extra]} is part of the ${PLANS[planWith(extra)].name} plan`;
  return (
    <EmptyState title={title} text={[text, !canManage && 'An owner or admin can change the plan.'].filter(Boolean).join(' ')}>
      {canManage && (
        <Link href="/billing" className={buttonStyles()}>
          See the plans
        </Link>
      )}
    </EmptyState>
  );
}
