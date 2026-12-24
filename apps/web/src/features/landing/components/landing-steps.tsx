import React from 'react';
import { SectionBar } from './section-bar';

const STEPS = [
  { title: 'Create the project', text: 'Give it a name and a short description. That is all you need to begin.' },
  { title: 'Put the work on the board', text: 'Add the tasks and move them along as your team gets things done.' },
  { title: 'Bring your client in', text: 'They get their own login and follow the project from there.' },
];

export function LandingSteps() {
  return (
    <section id="how-it-works" className="scroll-mt-16">
      <SectionBar number="03" label="How it works" />
      <ol className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-3 md:gap-10 md:py-28">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <span aria-hidden className="text-5xl font-semibold text-brand-orange">
              {index + 1}
            </span>
            <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
