import React from 'react';
import { BellRingingIcon, KanbanIcon, ShieldCheckIcon } from '@phosphor-icons/react/ssr';
import phoneDark from '../screens/phone-dark.webp';
import phoneLight from '../screens/phone-light.webp';
import ticketDark from '../screens/ticket-dark.webp';
import ticketLight from '../screens/ticket-light.webp';
import { IconCard } from './icon-card';
import { Screen } from './screen';
import { ScreenTile } from './screen-tile';
import { SectionLabel } from './section-label';

const POINTS = [
  {
    icon: KanbanIcon,
    title: 'Nothing to learn',
    text: 'Four steps, from “To do” to “Done”. Open the project and you know where it stands.',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Nothing to break',
    text: 'Click around as much as you like. Only the studio can change the plan.',
  },
  {
    icon: BellRingingIcon,
    title: 'You hear when it matters',
    text: 'Get a message when the studio needs your answer. In the app, by email or both: you choose.',
  },
];

export function LandingClients() {
  return (
    <section id="clients" className="scroll-mt-16 px-2 sm:px-4">
      <div className="mx-auto max-w-7xl rounded-3xl border border-line bg-white/[0.03] py-16 md:py-24">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-3 sm:px-8">
          <SectionLabel>For clients</SectionLabel>
          <h2 className="mt-6 text-center text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Always know
            <span className="block text-zinc-400">where it stands.</span>
          </h2>
          <p className="mt-5 max-w-md text-balance text-center leading-relaxed text-text-muted">
            You are paying for a project. You should be able to see it take shape.
          </p>
          <ul className="mt-12 grid w-full gap-4 md:grid-cols-3">
            <ScreenTile
              className="md:col-span-2"
              title="Point at the problem"
              text="Something looks wrong? Send a ticket with a picture and draw on it. No technical words needed."
            >
              <Screen
                dark={ticketDark}
                light={ticketLight}
                alt="A picture of a website. The client drew a circle around the opening hours and put two numbered pins on it."
                sizes="(max-width: 768px) 100vw, 40rem"
                className="absolute left-1/2 top-6 w-[92%] max-w-xl -translate-x-1/2 rounded-t-xl border border-b-0 border-line shadow-2xl"
              />
            </ScreenTile>
            <ScreenTile title="In your pocket" text="It works in the browser of your phone. There is nothing to install.">
              <Screen
                dark={phoneDark}
                light={phoneLight}
                alt="The dashboard of a client on a phone, with one task that needs an answer."
                sizes="15rem"
                className="absolute left-1/2 top-6 w-56 -translate-x-1/2 rounded-t-2xl border-4 border-b-0 border-bg-card shadow-2xl"
              />
            </ScreenTile>
            {POINTS.map((point) => (
              <IconCard key={point.title} {...point} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
