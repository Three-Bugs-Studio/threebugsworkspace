'use client';

import React, { useState } from 'react';
import { Layout, Users, ShieldAlert, Check } from 'reicon-react';

export const LandingPreview: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'studio' | 'client' | 'security'>('studio');

  return (
    <section id="architecture" className="border-b border-white/10 bg-[#090909] py-20 swiss-grid">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#FF6A00]">
            Platform Spotlight
          </h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#F5F5F3] sm:text-4xl font-display">
            Streamlined Workflows for Every Role
          </p>
        </div>

        <div className="mt-10 flex justify-center gap-3">
          <button
            onClick={() => setActiveTab('studio')}
            className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition ${
              activeTab === 'studio'
                ? 'bg-[#FF6A00] text-white shadow-lg shadow-[#FF6A00]/30'
                : 'bg-[#121212] border border-white/10 text-[#C0C0C5] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Layout className="h-4 w-4" /> Studio Operations
          </button>
          <button
            onClick={() => setActiveTab('client')}
            className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition ${
              activeTab === 'client'
                ? 'bg-[#FF6A00] text-white shadow-lg shadow-[#FF6A00]/30'
                : 'bg-[#121212] border border-white/10 text-[#C0C0C5] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Users className="h-4 w-4" /> Client Collaboration
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition ${
              activeTab === 'security'
                ? 'bg-[#FF6A00] text-white shadow-lg shadow-[#FF6A00]/30'
                : 'bg-[#121212] border border-white/10 text-[#C0C0C5] hover:bg-white/10 hover:text-white'
            }`}
          >
            <ShieldAlert className="h-4 w-4" /> API & Security Console
          </button>
        </div>

        <div className="mt-8 rounded-2xl border border-white/10 bg-[#121212] p-6 md:p-8">
          {activeTab === 'studio' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-xl font-bold text-[#F5F5F3]">Studio Management Console</h3>
                  <p className="text-sm text-[#C0C0C5]">Oversee multiple client organizations and project timelines</p>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-400">
                  Active Workspace
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#090909] p-4">
                  <span className="text-xs text-[#C0C0C5]">Client Organizations</span>
                  <p className="mt-1 text-2xl font-bold text-[#F5F5F3]">12 Teams</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#090909] p-4">
                  <span className="text-xs text-[#C0C0C5]">Pending Invitations</span>
                  <p className="mt-1 text-2xl font-bold text-[#FF6A00]">5 Invited</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#090909] p-4">
                  <span className="text-xs text-[#C0C0C5]">Custom Domain Status</span>
                  <p className="mt-1 text-2xl font-bold text-emerald-400">Active (app.studio.com)</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'client' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-xl font-bold text-[#F5F5F3]">Client Portal Interface</h3>
                  <p className="text-sm text-[#C0C0C5]">Role-scoped view for client feedback and milestone sign-offs</p>
                </div>
                <span className="rounded-full bg-[#FF6A00]/20 px-3 py-1 text-xs font-semibold text-[#FF6A00]">
                  Client Role Scope
                </span>
              </div>
              <ul className="space-y-3 text-sm text-[#C0C0C5]">
                <li className="flex items-center gap-3">
                  <Check className="h-5 w-5 text-emerald-400" /> Transparent project milestone tracking
                </li>
                <li className="flex items-center gap-3">
                  <Check className="h-5 w-5 text-emerald-400" /> Direct feedback submission on deliverables
                </li>
                <li className="flex items-center gap-3">
                  <Check className="h-5 w-5 text-emerald-400" /> Secure file attachments via S3/R2 storage
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-xl font-bold text-[#F5F5F3]">Security & Multi-Tenant Guard</h3>
                  <p className="text-sm text-[#C0C0C5]">HttpOnly cookie verification, rate limiting, and RBAC execution</p>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-400">
                  Hardened Protection
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#090909] p-4 font-mono text-xs text-[#C0C0C5] space-y-2">
                <p><span className="text-[#FF6A00]">GET</span> /api/v1/auth/me <span className="text-emerald-400">200 OK</span> (HttpOnly Cookie Validated)</p>
                <p><span className="text-emerald-400">POST</span> /api/v1/organizations/domains <span className="text-emerald-400">201 Created</span> (Tenant Isolated)</p>
                <p><span className="text-[#FF6A00]">POST</span> /api/v1/auth/login <span className="text-rose-400">429 Rate Limit</span> (Throttler Bucket Active)</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
