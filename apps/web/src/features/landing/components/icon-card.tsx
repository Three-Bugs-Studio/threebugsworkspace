import React from 'react';

interface IconCardProps {
  /** One of our icons, or the logo of a service. */
  icon: (props: { className?: string; weight?: 'duotone' }) => React.ReactNode;
  title: string;
  text: string;
}

export function IconCard({ icon: Icon, title, text }: IconCardProps) {
  return (
    <li className="scroll-in rounded-2xl border border-line bg-bg-card p-5 sm:p-6">
      <span aria-hidden className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-bg-dark text-brand-orange">
        <Icon weight="duotone" className="h-5 w-5" />
      </span>
      <h3 className="mt-5 font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-text-muted">{text}</p>
    </li>
  );
}
