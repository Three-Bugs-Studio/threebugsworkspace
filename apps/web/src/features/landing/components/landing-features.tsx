import React from 'react';

const FEATURE_ITEMS = [
  {
    code: '01',
    title: 'Multi-Tenant Context Resolution',
    description: 'Header & hostname middleware extracting X-Organization-Id and X-Workspace-Id into request context.',
  },
  {
    code: '02',
    title: 'Role-Based Access Control',
    description: 'NestJS RolesGuard enforcing OWNER, ADMIN, MEMBER, and CLIENT permissions on REST controllers.',
  },
  {
    code: '03',
    title: 'Member Invitations Service',
    description: 'Cryptographic 24-byte hex token generation with status tracking (PENDING, ACCEPTED, REVOKED).',
  },
  {
    code: '04',
    title: 'Custom Domain DNS Verification',
    description: 'Bind custom domains with automated Node.js DNS TXT record resolution and status validation.',
  },
  {
    code: '05',
    title: 'HttpOnly Cookie Authentication',
    description: 'Dual JWT access (15m) and refresh (7d) tokens stored strictly in HttpOnly cookies to prevent XSS attacks.',
  },
  {
    code: '06',
    title: 'Decoupled Domain Event Bus',
    description: 'EventEmitter2 in-process event dispatching and BullMQ background task execution across bounded contexts.',
  },
];

export const LandingFeatures: React.FC = () => {
  return (
    <section id="features" className="border-b border-white/10 bg-[#090909] py-16 swiss-grid">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-8">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#FF6A00]">
              Capabilities & Specifications
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#F5F5F3] sm:text-3xl font-display">
              System Capabilities & Engineering Standards
            </h2>
          </div>
          <p className="max-w-md text-xs text-[#C0C0C5] leading-relaxed">
            Clean Architecture and Domain-Driven Design (DDD) modular monolith with logical context boundaries.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-white/10 bg-[#121212] p-5 transition hover:border-[#FF6A00]/40 hover:shadow-lg hover:shadow-[#FF6A00]/5"
            >
              <span className="font-mono text-xs font-bold text-[#FF6A00]">{item.code}</span>
              <h3 className="mt-2 text-base font-semibold text-[#F5F5F3]">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#C0C0C5]">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
