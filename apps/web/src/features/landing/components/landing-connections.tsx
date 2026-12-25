import React from 'react';
import { DiamondIcon, GithubLogoIcon, TriangleIcon } from '@phosphor-icons/react/ssr';
import { IconCard } from './icon-card';
import { SectionLabel } from './section-label';

const CONNECTIONS = [
  { icon: GithubLogoIcon, title: 'GitHub', text: 'Commits and pull requests appear in the task they belong to. A fix can finish its task.' },
  { icon: TriangleIcon, title: 'Vercel', text: 'The task shows when its work is building, online or failed.' },
  { icon: DiamondIcon, title: 'Netlify', text: 'The same for Netlify. Nobody has to ask if it is live yet.' },
];

export function LandingConnections() {
  return (
    <section id="connections" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-5 py-20 sm:px-8 md:py-28">
        <SectionLabel>Connections</SectionLabel>
        <h2 className="mt-6 text-balance text-center text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
          Fits the tools
          <span className="block text-zinc-400">your team already uses.</span>
        </h2>
        <p className="mt-5 max-w-md text-balance text-center leading-relaxed text-text-muted">
          Connect a project once. After that, the board keeps up by itself.
        </p>
        <ul className="mt-12 grid w-full gap-4 md:grid-cols-3">
          {CONNECTIONS.map((connection) => (
            <IconCard key={connection.title} {...connection} />
          ))}
        </ul>
      </div>
    </section>
  );
}
