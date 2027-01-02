import React from 'react';
import Link from 'next/link';
import {
  ArrowUpIcon,
  ArrowUpRightIcon,
  DiscordLogoIcon,
  EnvelopeSimpleIcon,
  FacebookLogoIcon,
  GithubLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkedinLogoIcon,
  TiktokLogoIcon,
} from '@phosphor-icons/react/ssr';
import { Wordmark } from '@/components/wordmark';
import { CONTACT_EMAIL, GITHUB_URL, PAGE_LINKS, STUDIO_URL } from '../links';
import { StudioClock } from './studio-clock';

const CONTACTS = [
  { href: STUDIO_URL, label: '3bstudio.me', Icon: GlobeIcon },
  { href: GITHUB_URL, label: 'GitHub', Icon: GithubLogoIcon },
  { href: 'https://www.linkedin.com/company/three-bugs-studio', label: 'LinkedIn', Icon: LinkedinLogoIcon },
  { href: 'https://www.facebook.com/profile.php?id=61595572553695', label: 'Facebook', Icon: FacebookLogoIcon },
  { href: 'https://www.tiktok.com/@threebugsstudio', label: 'TikTok', Icon: TiktokLogoIcon },
  { href: 'https://www.instagram.com/threebugstudio/', label: 'Instagram', Icon: InstagramLogoIcon },
  { href: 'https://discord.gg/WDfhFdtqwv', label: 'Discord', Icon: DiscordLogoIcon },
  { href: `mailto:${CONTACT_EMAIL}`, label: 'Email', Icon: EnvelopeSimpleIcon },
];

const heading = 'font-mono text-xs uppercase tracking-widest';
const link = 'group flex items-center gap-1.5 py-3 hover:text-text-light sm:py-1.5';

export function LandingFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-16 sm:px-8 md:pt-24">
        <div className="grid gap-12 pb-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Wordmark />
            <p className="mt-6 max-w-sm text-xl leading-relaxed text-text-muted">
              One place for your studio, your clients and the work between you.
              <span className="mt-1 block w-fit border-b border-brand-orange/40 font-medium text-text-light">
                Clear projects, calm clients.
              </span>
            </p>
            <p className="my-8 border-l border-brand-orange/40 pl-3 font-mono text-xs uppercase tracking-[0.2em] text-text-muted">
              Every bug teaches. Every build improves.
            </p>
            <StudioClock />
          </div>
          <nav aria-label="Footer">
            <h2 className={`${heading} text-brand-orange`}>{'// Site index'}</h2>
            <ul className="mt-5 font-mono text-xs uppercase text-text-muted">
              {PAGE_LINKS.map(({ href, label }, index) => (
                <li key={href}>
                  <a href={href} className={link}>
                    0{index + 1} / {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className={`${heading} text-text-muted`}>{'// Connect'}</h2>
            <ul className="mt-5 grid w-fit grid-cols-4 gap-3 border border-line bg-bg-card p-3">
              {CONTACTS.map(({ href, label, Icon }) => (
                <li key={href}>
                  <a
                    href={href}
                    aria-label={label}
                    title={label}
                    className="grid h-11 w-11 place-items-center border border-line bg-bg-dark hover:border-brand-orange hover:bg-brand-orange hover:text-black"
                  >
                    <Icon aria-hidden weight="fill" className="h-5 w-5" />
                  </a>
                </li>
              ))}
            </ul>
            <a href={`mailto:${CONTACT_EMAIL}`} className={`${link} mt-4 w-fit font-mono text-xs text-text-muted`}>
              {CONTACT_EMAIL}
              <ArrowUpRightIcon aria-hidden className="h-3 w-3 text-brand-orange" />
            </a>
          </div>
        </div>
        <p aria-hidden className="@container overflow-hidden border-b border-line pb-4">
          <span className="block whitespace-nowrap text-[19cqw] font-semibold leading-[1.1] tracking-tighter">Three Bugs</span>
        </p>
        <div className="flex flex-col gap-6 pt-8 font-mono text-xs uppercase tracking-wider text-text-muted lg:flex-row lg:items-center lg:justify-between">
          <p>&copy; {new Date().getFullYear()} Three Bugs Studio &middot; Ho Chi Minh City</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/privacy" className="py-2.5 hover:text-text-light">
              Privacy
            </Link>
            <Link href="/terms" className="py-2.5 hover:text-text-light">
              Terms
            </Link>
            <Link href="/refunds" className="py-2.5 hover:text-text-light">
              Refunds
            </Link>
            <a
              href="#top"
              className="btn-raised flex items-center gap-2 bg-bg-card px-4 py-2.5 text-text-light"
            >
              Back to top
              <ArrowUpIcon aria-hidden className="h-3 w-3 text-brand-orange" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
