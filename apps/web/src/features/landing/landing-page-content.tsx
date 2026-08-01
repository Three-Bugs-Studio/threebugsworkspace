'use client';

import React from 'react';
import { LandingNav } from './components/landing-nav';
import { LandingHero } from './components/landing-hero';
import { LandingFeatures } from './components/landing-features';
import { LandingPreview } from './components/landing-preview';
import { LandingPricing } from './components/landing-pricing';
import { LandingFaq } from './components/landing-faq';
import { LandingFooter } from './components/landing-footer';

export const LandingPageContent: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <LandingNav />
      <main>
        <LandingHero />
        <LandingFeatures />
        <LandingPreview />
        <LandingPricing />
        <LandingFaq />
      </main>
      <LandingFooter />
    </div>
  );
};
