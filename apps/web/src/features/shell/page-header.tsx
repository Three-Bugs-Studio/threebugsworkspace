import React from 'react';
import type { Route } from 'next';
import Link from 'next/link';
import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';

interface PageHeaderProps {
  label: string;
  /** The list this page belongs to. The label then leads back to it. */
  backTo?: Route;
  title: React.ReactNode;
  description?: string | null;
  children?: React.ReactNode;
}

export function PageHeader({ label, backTo, title, description, children }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 sm:mb-8">
      <div className="min-w-0">
        {backTo ? (
          <Link href={backTo} className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-2 text-sm text-text-muted hover:text-text-light">
            <ArrowLeftIcon weight="bold" aria-hidden className="h-4 w-4" />
            {label}
          </Link>
        ) : (
          <p className="font-mono text-xs uppercase tracking-widest text-brand-orange">{`// ${label}`}</p>
        )}
        <h1 className="mt-1 break-words text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl whitespace-pre-line text-text-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
