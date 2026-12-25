import React from 'react';
import { LandingFooter } from '@/features/landing/components/landing-footer';
import { LandingNav } from '@/features/landing/components/landing-nav';

export const CONTACT_EMAIL = 'threebugstudio@gmail.com';

interface LegalPageProps {
  title: string;
  intro: string;
  /** Such as "25 December 2026". */
  updated: string;
  children: React.ReactNode;
}

export function LegalPage({ title, intro, updated, children }: LegalPageProps) {
  return (
    <>
      <LandingNav />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8 md:py-24">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
        <p className="mt-6 text-lg text-text-muted">{intro}</p>
        <p className="mt-4 text-sm text-text-muted">Last changed: {updated}</p>
        <div className="mt-12 space-y-10">{children}</div>
      </main>
      <LandingFooter />
    </>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 leading-relaxed text-text-muted [&_a]:text-text-light [&_a]:underline [&_li]:pl-1 [&_strong]:font-medium [&_strong]:text-text-light [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
      <h2 className="text-xl font-semibold text-text-light">{title}</h2>
      {children}
    </section>
  );
}

export function ContactLink() {
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}
