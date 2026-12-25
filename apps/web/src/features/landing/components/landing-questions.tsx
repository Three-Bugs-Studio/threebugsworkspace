import React from 'react';
import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import { SectionLabel } from './section-label';

const QUESTIONS = [
  {
    question: 'What does my client need to start?',
    answer: 'An email address. You send an invite, they open the link and choose a password. There is nothing to install.',
  },
  {
    question: 'Can my client see everything?',
    answer: 'No. They see only the projects you invite them to. Internal tasks and the team chat stay with your team.',
  },
  {
    question: 'Does it work on a phone?',
    answer: 'Yes, in the browser of any modern phone.',
  },
  {
    question: 'Who makes this?',
    answer: 'Three Bugs Studio, a small software studio in Ho Chi Minh City. The code is open, so you can also run your own copy.',
  },
];

export function LandingQuestions() {
  return (
    <section id="questions" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 md:grid-cols-[2fr_3fr] md:py-28">
        <div>
          <SectionLabel>Questions</SectionLabel>
          <h2 className="mt-6 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Good to know
            <span className="block text-zinc-400">before you start.</span>
          </h2>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {question}
                <CaretDownIcon aria-hidden className="h-5 w-5 shrink-0 text-text-muted transition-transform group-open:rotate-180" />
              </summary>
              <p className="max-w-lg pb-6 leading-relaxed text-text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
