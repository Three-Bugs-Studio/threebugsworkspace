import React from 'react';
import type { Metadata } from 'next';
import { ContactLink, LegalPage, LegalSection } from '@/features/legal';

export const metadata: Metadata = {
  title: 'Refunds | Three Bugs Workspace',
  description: 'Not happy with a paid plan of Three Bugs Workspace? Get your money back within 14 days.',
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refunds"
      intro="Not happy with a paid plan? You get your money back within 14 days."
      updated="25 December 2026"
    >
      <LegalSection title="14 days, no questions">
        <p>
          Ask within 14 days after a payment and we give you all of that payment back. You do not have to tell us why.
          This is true for your first payment and for every later one.
        </p>
      </LegalSection>
      <LegalSection title="How to ask">
        <p>
          Write to <ContactLink /> from the email address you paid with. The money goes back the same way you paid. How
          fast it arrives depends on your bank.
        </p>
      </LegalSection>
      <LegalSection title="What happens to your work">
        <p>After a refund your studio goes back to the free plan. We do not delete your projects because of it.</p>
      </LegalSection>
      <LegalSection title="Stopping a paid plan">
        <p>
          You can cancel at any time. You keep the paid plan until the end of the time you paid for, and then you pay
          nothing more.
        </p>
      </LegalSection>
      <LegalSection title="Your rights">
        <p>The law where you live may give you more rights. This page does not take any of them away.</p>
      </LegalSection>
    </LegalPage>
  );
}
