import React from 'react';
import { Check, ArrowRight } from 'reicon-react';

const PRICING_PLANS = [
  {
    name: 'Studio Starter',
    price: '$49',
    period: '/ month',
    description: 'Perfect for small software studios and agencies managing up to 5 client workspaces.',
    features: [
      'Up to 5 Client Workspaces',
      'Multi-Tenant Tenant Isolation',
      'HttpOnly Cookie Authentication',
      'Google & GitHub OAuth SSO',
      'Standard Support',
    ],
    cta: 'Start Free Trial',
    popular: false,
  },
  {
    name: 'Agency Pro',
    price: '$149',
    period: '/ month',
    description: 'Designed for growing software agencies delivering custom solutions at scale.',
    features: [
      'Unlimited Client Workspaces',
      'Role-Based Access Control (RBAC)',
      'Organization Member Invitations',
      'Custom Domain Mapping (app.agency.com)',
      'Neon Serverless Postgres Scaling',
      'Priority Support',
    ],
    cta: 'Get Started with Pro',
    popular: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'Dedicated infrastructure, custom SLAs, and microservice migration path for enterprise organizations.',
    features: [
      'Dedicated Database Instance',
      'Custom Domain SSL Certificate Provisioning',
      'Audit Log Streaming & Security Guards',
      'Dedicated Migration Support',
      '24/7 SLA Guarantee',
    ],
    cta: 'Contact Enterprise Team',
    popular: false,
  },
];

export const LandingPricing: React.FC = () => {
  return (
    <section id="pricing" className="border-b border-white/10 bg-[#090909] py-20 swiss-grid">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#FF6A00]">
            Transparent Pricing
          </h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#F5F5F3] sm:text-4xl font-display">
            Predictable Costs for Software Studios
          </p>
          <p className="mt-4 text-[#C0C0C5]">
            No hidden fees, no per-seat client penalties. Scale your studio operations with confidence.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`pricing-card-container relative flex flex-col rounded-2xl border p-8 transition ${
                plan.popular
                  ? 'border-[#FF6A00] bg-[#121212] shadow-2xl shadow-[#FF6A00]/20'
                  : 'border-white/10 bg-[#121212]/60 hover:border-white/20'
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-[#FF6A00] px-3.5 py-1 text-[11px] font-bold tracking-wide uppercase text-white shadow-md">
                  Most Popular
                </span>
              )}

              <h3 className="text-xl font-bold text-[#F5F5F3]">{plan.name}</h3>
              <p className="mt-2 text-sm text-[#C0C0C5] leading-relaxed">{plan.description}</p>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-[#F5F5F3]">{plan.price}</span>
                <span className="text-sm font-medium text-[#C0C0C5]">{plan.period}</span>
              </div>

              <ul className="mt-8 space-y-3.5 text-sm text-[#C0C0C5] flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-3">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <a
                href="/register"
                className={`btn-stacked mt-8 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
                  plan.popular
                    ? 'bg-[#FF6A00] text-white border border-[#FF6A00] shadow-lg shadow-[#FF6A00]/30 hover:bg-[#FF6A00]'
                    : 'bg-[#121212] border border-white/15 text-[#F5F5F3] hover:bg-white/10 hover:text-white'
                }`}
              >
                {plan.cta} <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
