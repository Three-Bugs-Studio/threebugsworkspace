import React from 'react';
import Link from 'next/link';
import { buttonStyles } from '@threebugs/ui';
import { SampleProject } from './sample-project';

export function LandingHero() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-8 md:pb-28 md:pt-24">
      <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight md:text-7xl">
        You run the project.
        <span className="block text-zinc-400">Your client sees it move.</span>
      </h1>
      <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <p className="max-w-lg text-lg leading-relaxed text-text-muted">
          Three Bugs Workspace gives your studio one board for every project, and gives your clients a clear view of
          the progress.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/register" className={buttonStyles('primary', 'lg')}>
            Create your workspace
          </Link>
          <a href="#clients" className={buttonStyles('secondary', 'lg')}>
            What clients see
          </a>
        </div>
      </div>
      <SampleProject />
    </section>
  );
}
