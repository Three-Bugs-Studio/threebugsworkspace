import React from 'react';
import Link from 'next/link';
import { buttonStyles } from '@threebugs/ui';
import { LandingBenefits } from './components/landing-benefits';
import { LandingFooter } from './components/landing-footer';
import { LandingHero } from './components/landing-hero';
import { LandingNav } from './components/landing-nav';
import { LandingSteps } from './components/landing-steps';

const STUDIO_BENEFITS = [
  {
    title: 'Every project in one place',
    text: 'See what is planned, active, on hold or finished without digging through chats and spreadsheets.',
  },
  {
    title: 'One board for the whole team',
    text: 'Move a task and everyone looking at the board sees it move. No more asking who is doing what.',
  },
  {
    title: 'Deadlines you can see coming',
    text: 'Every task can carry a due date and a priority, so the urgent work stands out.',
  },
  {
    title: 'The board is the status report',
    text: 'Your client reads the same board you work on. You spend less time writing updates.',
  },
];

const CLIENT_BENEFITS = [
  {
    title: 'See progress any time',
    text: 'Look up what is done, what is being worked on and what comes next. No need to wait for a call.',
  },
  {
    title: 'Nothing to learn',
    text: 'Log in, open the project and read four columns from left to right.',
  },
  {
    title: 'Nothing to break',
    text: 'You can open every task, but only the studio can change it. Click around as much as you like.',
  },
  {
    title: 'Works on your phone',
    text: 'Check on your project from the office, from home or between two meetings.',
  },
];

export function LandingPageContent() {
  return (
    <>
      <LandingNav />
      <main>
        <LandingHero />
        <LandingBenefits
          id="studios"
          number="01"
          label="For studios"
          title="Less reporting."
          titleMuted="More building."
          intro="Your team already does the work. Let the work show its own progress."
          benefits={STUDIO_BENEFITS}
        />
        <LandingBenefits
          id="clients"
          number="02"
          label="For clients"
          title="Always know"
          titleMuted="where it stands."
          intro="You are paying for a project. You should be able to see it take shape."
          benefits={CLIENT_BENEFITS}
        />
        <LandingSteps />
        <section className="border-t border-line">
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
