import React from 'react';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard | Three Bugs Workspace',
  description: 'Manage your workspaces, projects, and active Kanban tasks.',
};

export default function DashboardPage() {
  return (
    <div className="p-8 text-white">
      <h1 className="text-2xl font-bold mb-2">Workspace Dashboard</h1>
      <p className="text-sm text-zinc-400">Welcome to Three Bugs Workspace.</p>
    </div>
  );
}
