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
                Three Bugs <span className="text-amber-500">Workspace</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              Enterprise multi-tenant workspace, project delivery, and client portal platform for software studios, agencies, and their clients.
            </p>

            {/* User Requested Footer Social Container */}
            <div className="footer-social-card pt-2">
              <a
                href="https://github.com/Three-Bugs-Studio/threebugsworkspace"
                target="_blank"
                rel="noreferrer"
                className="socialContainer containerOne"
                aria-label="GitHub"
              >
                <svg className="socialSvg" viewBox="0 0 24 24">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
              </a>
              <a
                href="https://discord.gg"
                target="_blank"
                rel="noreferrer"
                className="socialContainer containerTwo"
                aria-label="Discord"
              >
                <svg className="socialSvg" viewBox="0 0 24 24">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noreferrer"
                className="socialContainer containerThree"
                aria-label="X / Twitter"
              >
                <svg className="socialSvg" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="socialContainer containerFour"
                aria-label="LinkedIn"
              >
                <svg className="socialSvg" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>
            </div>

            <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              All Core Services Operational
            </div>
          </div>

          {/* Column 1: Product */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">Product</p>
            <ul className="space-y-2 text-xs">
              <li><a href="#features" className="hover:text-amber-400 transition">Multi-Tenant Isolation</a></li>
              <li><a href="#features" className="hover:text-amber-400 transition">Project Delivery</a></li>
              <li><a href="#features" className="hover:text-amber-400 transition">Client Portals</a></li>
              <li><a href="#features" className="hover:text-amber-400 transition">Custom Domains</a></li>
              <li><a href="#pricing" className="hover:text-amber-400 transition">Pricing Plans</a></li>
            </ul>
          </div>

          {/* Column 2: Architecture */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">Architecture</p>
            <ul className="space-y-2 text-xs">
              <li><a href="#architecture" className="hover:text-amber-400 transition">Modular Monolith</a></li>
              <li><a href="#architecture" className="hover:text-amber-400 transition">Neon Postgres DB</a></li>
              <li><a href="#architecture" className="hover:text-amber-400 transition">Domain Event Bus</a></li>
              <li><a href="#architecture" className="hover:text-amber-400 transition">HttpOnly Cookie Auth</a></li>
              <li><a href="#architecture" className="hover:text-amber-400 transition">Rate Limit Guards</a></li>
            </ul>
          </div>

          {/* Column 3: Developers & Studio */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">Developers</p>
            <ul className="space-y-2 text-xs">
              <li><a href="/api/docs" className="hover:text-amber-400 transition">OpenAPI Documentation</a></li>
              <li><a href="https://github.com/Three-Bugs-Studio/threebugsworkspace" target="_blank" rel="noreferrer" className="hover:text-amber-400 transition">GitHub Repository</a></li>
              <li><a href="#faq" className="hover:text-amber-400 transition">Technical FAQ</a></li>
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
