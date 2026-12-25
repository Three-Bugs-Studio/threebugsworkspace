import React from 'react';

/** Drawn here instead of loaded, so that the letters follow the theme. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 80" className={className}>
      <path d="M14 6 H4 V74 H14 M106 6 H116 V74 H106" fill="none" stroke="#FF6A00" strokeWidth="5" strokeLinecap="square" />
      <g transform="translate(2 0)">
        <path
          d="M20 16 H44 L52 24 V36 L48 40 L52 44 V56 L44 64 H20 V56 H40.7 L44 52.7 V48 L40 44 H28 V36 H40 L44 32 V27.3 L40.7 24 H20 Z M62 16 H88 L96 24 V36 L92 40 L96 44 V56 L88 64 H62 Z M70 24 V36 H84 L88 32 V27.3 L84.7 24 Z M70 44 V56 H84.7 L88 52.7 V48 L84 44 Z"
          fill="currentColor"
        />
        <path d="M74 20 V12 L68 6 M84 20 V12 L90 6" fill="none" stroke="currentColor" strokeWidth="4" />
      </g>
    </svg>
  );
}
