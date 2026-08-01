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
    <section id="features" className="border-t border-slate-800/80 bg-slate-950 py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-8">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-indigo-400">
              Core Architecture
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              System Capabilities & Engineering Standards
            </h2>
          </div>
          <p className="max-w-md text-xs text-slate-400 leading-relaxed">
            Clean Architecture and Domain-Driven Design (DDD) modular monolith with logical context boundaries.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-5 transition hover:border-slate-700 hover:bg-slate-900/80"
            >
              <span className="font-mono text-xs font-bold text-indigo-400">{item.code}</span>
              <h3 className="mt-2 text-base font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
