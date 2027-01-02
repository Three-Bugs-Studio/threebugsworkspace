import React from 'react';
import Link from 'next/link';
import askDark from '../screens/ask-dark.webp';
import askLight from '../screens/ask-light.webp';
import dashboardDark from '../screens/dashboard-dark.webp';
import dashboardLight from '../screens/dashboard-light.webp';
import phoneDark from '../screens/phone-dark.webp';
import phoneLight from '../screens/phone-light.webp';
import { raisedButton } from '../button-styles';
import { Cube } from './cube';
import { Screen } from './screen';
import { SectionLabel } from './section-label';

export function LandingHero() {
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="iso-grid absolute inset-0 -z-10" />
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:px-8 md:pb-28 md:pt-20">
        <div className="relative">
          <Cube className="absolute -top-4 right-0 w-36 max-lg:hidden" />
          <Cube isOrange className="absolute bottom-16 right-[22%] w-20 max-lg:hidden" />
          <Cube className="absolute bottom-0 right-[4%] w-12 max-lg:hidden" />
          <SectionLabel>For studios and their clients</SectionLabel>
          <h1 className="mt-8 text-balance text-[2.75rem] font-semibold leading-[1.04] tracking-tighter sm:text-6xl md:text-7xl lg:text-[5rem]">
            You run the project.
            <span className="block text-brand-orange">Your client sees it move.</span>
          </h1>
          <p className="mt-8 max-w-xl text-pretty text-lg leading-relaxed text-text-muted">
            One board for your team. One clear view for your client. Fewer “any news?” messages for everybody.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link href="/register" className={raisedButton()}>
              Create your workspace
            </Link>
            <a
              href="#studios"
              className="py-3 font-mono text-xs uppercase tracking-widest underline decoration-brand-orange underline-offset-8 hover:text-brand-orange"
            >
              Look inside →
            </a>
          </div>
        </div>

        <div className="relative mt-16 pl-2 md:mt-20">
          <div className="block-raised overflow-hidden bg-bg-card">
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
