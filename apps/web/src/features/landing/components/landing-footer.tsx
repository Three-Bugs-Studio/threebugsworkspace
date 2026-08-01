import React from 'react';
import Image from 'next/image';

export const LandingFooter: React.FC = () => {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 text-slate-400 py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-slate-900">
          {/* Brand Column */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <Image
                src="/android-chrome-192x192.png"
                alt="Three Bugs Logo"
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg border border-slate-800 shadow-sm"
              />
              <span className="text-base font-bold text-white tracking-tight">
                Three Bugs <span className="text-indigo-400">Workspace</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              Enterprise multi-tenant workspace, project delivery, and client portal platform for software studios, agencies, and their clients.
            </p>
            <div className="flex items-center gap-2 pt-2 text-[11px] font-mono text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              All Core Services Operational
            </div>
          </div>

          {/* Column 1: Product */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">Product</p>
            <ul className="space-y-2 text-xs">
              <li><a href="#features" className="hover:text-indigo-400 transition">Multi-Tenant Isolation</a></li>
              <li><a href="#features" className="hover:text-indigo-400 transition">Project Delivery</a></li>
              <li><a href="#features" className="hover:text-indigo-400 transition">Client Portals</a></li>
              <li><a href="#features" className="hover:text-indigo-400 transition">Custom Domains</a></li>
              <li><a href="#pricing" className="hover:text-indigo-400 transition">Pricing Plans</a></li>
            </ul>
          </div>

          {/* Column 2: Architecture */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">Architecture</p>
            <ul className="space-y-2 text-xs">
              <li><a href="#architecture" className="hover:text-indigo-400 transition">Modular Monolith</a></li>
              <li><a href="#architecture" className="hover:text-indigo-400 transition">Neon Postgres DB</a></li>
              <li><a href="#architecture" className="hover:text-indigo-400 transition">Domain Event Bus</a></li>
              <li><a href="#architecture" className="hover:text-indigo-400 transition">HttpOnly Cookie Auth</a></li>
              <li><a href="#architecture" className="hover:text-indigo-400 transition">Rate Limit Guards</a></li>
            </ul>
          </div>

          {/* Column 3: Developers & Studio */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">Developers</p>
            <ul className="space-y-2 text-xs">
              <li><a href="/api/docs" className="hover:text-indigo-400 transition">OpenAPI Documentation</a></li>
              <li><a href="https://github.com/Three-Bugs-Studio/threebugsworkspace" target="_blank" rel="noreferrer" className="hover:text-indigo-400 transition">GitHub Repository</a></li>
              <li><a href="#faq" className="hover:text-indigo-400 transition">Technical FAQ</a></li>
              <li><span className="text-slate-500">Font: Be Vietnam Pro (EN / VI)</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} Three Bugs Studio. All rights reserved. Apache-2.0 License.</p>
          <div className="flex items-center gap-6">
            <a href="#privacy" className="hover:text-slate-400 transition">Privacy Policy</a>
            <a href="#terms" className="hover:text-slate-400 transition">Terms of Service</a>
            <a href="#security" className="hover:text-slate-400 transition">Security Policy</a>
          </div>
        </div>
      </div>
    </footer>
  );
};
