import React from 'react';

interface PageHeaderProps {
  label: string;
  title: string;
  description?: string | null;
  children?: React.ReactNode;
}

export function PageHeader({ label, title, description, children }: PageHeaderProps) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-mono text-xs uppercase tracking-widest text-brand-orange">{`// ${label}`}</p>
        <h1 className="mt-1 break-words text-3xl font-bold">{title}</h1>
        {description && <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-text-muted">{description}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
