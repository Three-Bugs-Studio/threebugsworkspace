import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLink, LegalPage, LegalSection } from '@/features/legal';

export const metadata: Metadata = {
  title: 'Terms | Three Bugs Workspace',
  description: 'The rules for using Three Bugs Workspace.',
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      intro="The rules for using this website. By creating an account you agree to them."
      updated="25 December 2026"
    >
      <LegalSection title="The service">
        <p>
          Three Bugs Workspace is a place where studios plan projects and their clients follow along. Three Bugs Studio
          runs it.
        </p>
      </LegalSection>
      <LegalSection title="Your account">
        <ul>
          <li>Use your own name and an email address that belongs to you.</li>
          <li>Keep your password to yourself. If you lose a device, log out everywhere in the settings.</li>
          <li>A studio decides who is in its workspace and what its clients can see.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Your content">
        <p>
          What you write and upload stays yours. You allow us to store it and to show it to the people in your
          workspace, because the service cannot work without that. Upload only what you have the right to share.
        </p>
        <p>
          How we treat personal data is on the <Link href="/privacy">privacy page</Link>.
        </p>
      </LegalSection>
      <LegalSection title="Paid plans">
        <p>
          The free plan costs nothing. Paid plans are not open yet. The prices are on the{' '}
          <Link href="/#pricing">homepage</Link>.
        </p>
        <p>
          When they open, Paddle.com sells them for us as the merchant of record. This means that Paddle takes the
          payment, adds the tax and sends the invoice. A paid plan renews by itself until you cancel it.
        </p>
        <p>
          You can get your money back within 14 days. See the <Link href="/refunds">refunds page</Link>.
        </p>
      </LegalSection>
      <LegalSection title="What is not allowed">
        <ul>
          <li>Breaking the law, or harming or harassing others.</li>
          <li>Spreading viruses or sending spam.</li>
          <li>Trying to get into accounts or data that are not yours, or overloading the service.</li>
        </ul>
        <p>We may close an account that does this.</p>
      </LegalSection>
      <LegalSection title="No guarantee">
        <p>
          The service is new and offered as it is. It can be slow, go down or contain mistakes, so keep your own copy
          of anything important. As far as the law allows, we are not liable for damage from using it.
        </p>
      </LegalSection>
      <LegalSection title="Ending it">
        <p>
          You can stop at any time. You can delete your account, and an owner the whole studio, in the settings. If we ever close the
          service, we will tell you by email first, so that you can save your work.
        </p>
      </LegalSection>
      <LegalSection title="Open source">
        <p>
          The program itself is open source under the Apache 2.0 license. These terms are about using this website,
          not about the code.
        </p>
      </LegalSection>
      <LegalSection title="Changes">
        <p>If we change these terms, we change the date at the top. Questions? Write to <ContactLink />.</p>
      </LegalSection>
    </LegalPage>
  );
}
