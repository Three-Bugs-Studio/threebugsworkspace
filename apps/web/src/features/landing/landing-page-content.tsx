import React from 'react';
import Link from 'next/link';
import { buttonStyles } from '@threebugs/ui';
import { LandingClients } from './components/landing-clients';
import { LandingConnections } from './components/landing-connections';
import { LandingFooter } from './components/landing-footer';
import { LandingHero } from './components/landing-hero';
import { LandingNav } from './components/landing-nav';
import { LandingPricing } from './components/landing-pricing';
import { LandingQuestions } from './components/landing-questions';
import { LandingSteps } from './components/landing-steps';
import { LandingStudios } from './components/landing-studios';

export function LandingPageContent() {
  return (
    <>
      <LandingNav />
      <main>
        <LandingHero />
        <LandingStudios />
        <LandingConnections />
        <LandingClients />
        <LandingSteps />
        <LandingPricing />
        <LandingQuestions />
        <section className="relative isolate overflow-hidden border-t border-line">
          <div aria-hidden className="dashboard-glow absolute inset-0 -z-10" />
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 md:flex-row md:items-end md:justify-between md:py-28">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              Start with one project.
              <span className="block text-zinc-400">See how it feels.</span>
            </h2>
            <Link href="/register" className={buttonStyles('primary', 'lg')}>
              Create your workspace
            </Link>
          </div>
        </section>
      </main>
      <LandingFooter />
    </>
  );
}
