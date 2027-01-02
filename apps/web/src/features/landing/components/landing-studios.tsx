import React from 'react';
import Link from 'next/link';
import approvalDark from '../screens/approval-dark.webp';
import approvalLight from '../screens/approval-light.webp';
import boardDark from '../screens/board-dark.webp';
import boardLight from '../screens/board-light.webp';
import columnDark from '../screens/column-dark.webp';
import columnLight from '../screens/column-light.webp';
import timelineDark from '../screens/timeline-dark.webp';
import timelineLight from '../screens/timeline-light.webp';
import { raisedButton } from '../button-styles';
import { Screen } from './screen';
import { ScreenTile } from './screen-tile';
import { SectionLabel } from './section-label';

const HALF = '(max-width: 768px) 48rem, 48rem';

export function LandingStudios() {
  return (
    <section id="studios" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 md:py-28">
        <SectionLabel>For studios</SectionLabel>
        <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Less reporting.
            <span className="block text-brand-orange">More building.</span>
          </h2>
          <div className="max-w-sm">
            <p className="leading-relaxed text-text-muted">
              Your team already does the work. Let the work show its own progress.
            </p>
            <Link href="/register" className={`${raisedButton()} mt-5`}>
              Get started
            </Link>
          </div>
        </div>
        <ul className="mt-12 grid gap-7 pl-2 md:grid-cols-6">
          <ScreenTile
            className="md:col-span-3"
            title="The board is the report"
            text="Move a task and everybody sees it, also your client. You write fewer updates."
          >
            <Screen
              dark={boardDark}
              light={boardLight}
              alt="A board with the columns To do, In progress, In review and Done."
              sizes={HALF}
              className="absolute left-5 top-5 w-[48rem] max-w-none rounded-tl-lg"
            />
          </ScreenTile>
          <ScreenTile
            className="md:col-span-3"
            title="Deadlines you can see coming"
            text="The same tasks on a timeline. When a plan changes, drag the task to its new days."
          >
            <Screen
              dark={timelineDark}
              light={timelineLight}
              alt="A timeline with one bar for each task and a line that marks today."
              sizes={HALF}
              className="absolute left-5 top-5 w-[48rem] max-w-none rounded-tl-lg"
            />
          </ScreenTile>
          <ScreenTile
            className="md:col-span-4"
            title="A clear yes, in writing"
            text="Ask your client to approve a task. The answer and the date stay with the task, not in a chat."
          >
            <Screen
              dark={approvalDark}
              light={approvalLight}
              alt="A task that asks the client to approve it or to ask for changes."
              sizes="(max-width: 768px) 100vw, 40rem"
              className="absolute left-1/2 top-6 w-[92%] max-w-xl -translate-x-1/2 rounded-t-xl border border-b-0 border-line shadow-2xl"
            />
          </ScreenTile>
          <ScreenTile
            className="md:col-span-2"
            title="Private stays private"
            text="Mark a task as internal and only your team can see it."
          >
            <Screen
              dark={columnDark}
              light={columnLight}
              alt="A task with the mark Internal."
              sizes="20rem"
              className="absolute bottom-6 left-1/2 w-60 -translate-x-1/2 rounded-lg shadow-2xl"
            />
          </ScreenTile>
        </ul>
      </div>
    </section>
  );
}
