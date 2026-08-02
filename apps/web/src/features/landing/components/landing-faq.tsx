'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'reicon-react';

const FAQ_ITEMS = [
  {
    question: 'How does multi-tenant isolation protect our organization data?',
    answer:
      'Tenant isolation middleware intercepts every API request, extracting organization and workspace headers or custom domain bindings. Requests are strictly scoped to verified organization boundaries before database queries execute.',
  },
  {
    question: 'Why are authentication tokens stored strictly in HttpOnly cookies instead of localStorage?',
    answer:
      'Storing access and refresh tokens in HttpOnly, SameSite=Lax cookies prevents JavaScript cross-site scripting (XSS) attacks from stealing user credentials. Tokens are never exposed to browser localStorage or client script access.',
  },
  {
    question: 'How does custom domain mapping work with DNS verification?',
    answer:
      'Organization owners can register a custom domain (e.g. app.yourstudio.com). The system issues a unique DNS TXT verification token. Once the TXT record is propagated, our DNS verifier marks the domain active for custom routing.',
  },
  {
    question: 'What database powers Three Bugs Workspace?',
    answer:
      'The platform uses Neon Serverless Postgres via Prisma ORM. This enables serverless autoscaling, copy-on-write database branching for development, and instant scale-to-zero efficiency.',
  },
  {
    question: 'Can the Modular Monolith architecture be migrated to microservices?',
    answer:
      'Yes. The codebase strictly follows Clean Architecture and Domain-Driven Design (DDD). Each bounded context (Auth, Workspace, Projects) is decoupled, enabling seamless extraction into independent microservices as scaling demands grow.',
  },
];

export const LandingFaq: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="border-b border-white/10 bg-[#090909] py-20 swiss-grid">
      <div className="mx-auto max-w-4xl px-6">
        <div className="text-center">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#FF6A00]">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#F5F5F3] sm:text-4xl font-display">
            Technical & Operational Details
          </p>
        </div>

        <div className="mt-12 space-y-4">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={item.question}
                className="rounded-2xl border border-white/10 bg-[#121212] overflow-hidden transition"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full items-center justify-between p-6 text-left font-semibold text-[#F5F5F3] hover:text-[#FF6A00] transition"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#C0C0C5] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#FF6A00]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-6 text-sm text-[#C0C0C5] leading-relaxed border-t border-white/10 pt-4">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
