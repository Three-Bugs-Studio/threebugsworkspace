import React from 'react';
import { SectionBar } from './section-bar';

interface LandingBenefitsProps {
  id: string;
  number: string;
  label: string;
  title: string;
  titleMuted: string;
  intro: string;
  benefits: { title: string; text: string }[];
}

export function LandingBenefits({ id, number, label, title, titleMuted, intro, benefits }: LandingBenefitsProps) {
  return (
    <section id={id} className="scroll-mt-16">
      <SectionBar number={number} label={label} />
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-[2fr_3fr] md:py-28">
        <div>
          <h2 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            {title}
            <span className="block text-zinc-400">{titleMuted}</span>
          </h2>
          <p className="mt-6 max-w-sm leading-relaxed text-text-muted">{intro}</p>
        </div>
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
          {benefits.map((benefit) => (
            <li key={benefit.title} className="border-t border-line pt-5">
              <h3 className="text-lg font-semibold">{benefit.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{benefit.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
