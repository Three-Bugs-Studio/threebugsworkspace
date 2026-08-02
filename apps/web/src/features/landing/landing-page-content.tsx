'use client';

import React from 'react';
import { LanguageProvider } from './context/language-context';
import { LandingNav } from './components/landing-nav';
import { LandingHero } from './components/landing-hero';
import { LandingArchitecture } from './components/landing-architecture';
import { LandingFeatures } from './components/landing-features';
import { LandingPreview } from './components/landing-preview';
import { LandingPricing } from './components/landing-pricing';
import { LandingFaq } from './components/landing-faq';
import { LandingFooter } from './components/landing-footer';

export const LandingPageContent: React.FC = () => {
  return (
    <LanguageProvider>
      <div className="min-h-screen bg-[#090909] text-[#F5F5F3] font-sans">
        <LandingNav />
        <main>
          <LandingHero />
          <LandingArchitecture />
          <LandingFeatures />
          <LandingPreview />
          <LandingPricing />
          <LandingFaq />
        </main>
        <LandingFooter />
      </div>
    </LanguageProvider>
  );
};
