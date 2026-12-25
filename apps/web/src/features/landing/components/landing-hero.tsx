import React from 'react';
import Link from 'next/link';
import { buttonStyles } from '@threebugs/ui';
import askDark from '../screens/ask-dark.webp';
import askLight from '../screens/ask-light.webp';
import dashboardDark from '../screens/dashboard-dark.webp';
import dashboardLight from '../screens/dashboard-light.webp';
import phoneDark from '../screens/phone-dark.webp';
import phoneLight from '../screens/phone-light.webp';
import { Screen } from './screen';
import { SectionLabel } from './section-label';

export function LandingHero() {
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="hero-grid swiss-grid absolute inset-0 -z-10" />
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:px-8 md:pb-28 md:pt-20">
        <div className="flex flex-col items-center text-center">
          <SectionLabel>For studios and their clients</SectionLabel>
          <h1 className="mt-6 text-balance text-[2.75rem] font-semibold leading-[1.08] tracking-tight sm:text-5xl md:text-7xl">
            You run the project.
            <span className="block text-zinc-400">Your client sees it move.</span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-text-muted">
            One board for your team. One clear view for your client. Fewer “any news?” messages for everybody.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/register" className={buttonStyles('primary', 'lg')}>
              Create your workspace
            </Link>
            <a href="#studios" className={buttonStyles('secondary', 'lg')}>
              Look inside
            </a>
          </div>
        </div>

        <div className="relative mt-14 md:mt-20">
          <div className="overflow-hidden rounded-2xl border border-line bg-bg-card p-2 shadow-2xl">
            <div aria-hidden className="flex gap-1.5 px-2 pb-3 pt-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-orange" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            </div>
            <div className="overflow-hidden rounded-xl border border-line">
              {/* On a phone the whole screen would be too small to read, so it shows the part next to the menu. */}
              <Screen
                dark={dashboardDark}
                light={dashboardLight}
                alt="The dashboard of a studio: finished tasks per day, a calendar with due dates, what waits for an answer, tasks by status and the progress of each project."
                sizes="(max-width: 640px) 56rem, (max-width: 1152px) 100vw, 1100px"
                priority
                className="max-sm:-ml-[11.2rem] max-sm:w-[56rem] max-sm:max-w-none"
              />
            </div>
          </div>
          <Screen
            dark={askDark}
            light={askLight}
            alt="What the client gets: a question with the buttons Approve and Ask for changes."
            sizes="320px"
            className="relative -mt-10 ml-4 w-[80%] max-w-xs rounded-xl border border-line shadow-2xl md:absolute md:-bottom-12 md:-left-3 md:mt-0 md:ml-0 xl:-left-14"
          />
          <Screen
            dark={phoneDark}
            light={phoneLight}
            alt="The same project on the phone of the client."
            sizes="208px"
            className="absolute -bottom-20 -right-2 w-40 rounded-2xl border-4 border-bg-card shadow-2xl max-md:hidden! lg:w-48 xl:-right-14"
          />
        </div>
      </div>
    </section>
  );
}
