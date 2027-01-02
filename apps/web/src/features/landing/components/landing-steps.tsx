import React from 'react';
import { SectionLabel } from './section-label';

const STEPS = [
  { title: 'Create the project', text: 'Give it a name and a short description. That is all you need to begin.' },
  { title: 'Put the work on the board', text: 'Add the tasks and move them along as your team gets things done.' },
  { title: 'Bring your client in', text: 'Send an invite by email. They follow the project and answer your questions from there.' },
];

export function LandingSteps() {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 md:py-28">
        <SectionLabel>How it works</SectionLabel>
        <h2 className="mt-6 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
          Ready in <span className="text-brand-orange">three steps.</span>
        </h2>
        <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-10">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden className="flex items-center gap-4 font-mono text-sm">
                <span className="grid h-10 w-10 shrink-0 place-items-center border border-brand-orange bg-brand-orange/10 text-brand-orange">
                  {index + 1}
                </span>
                <span className="h-px flex-1 bg-line" />
              </span>
              <h3 className="mt-6 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
