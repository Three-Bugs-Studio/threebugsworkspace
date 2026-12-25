import React from 'react';

/** Only a picture. The card says the same in words. */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  // Rounded down, so that 100% means all of them.
  const percent = total && Math.floor((done / total) * 100);

  return (
    <span aria-hidden className="relative grid h-14 w-14 shrink-0 place-items-center">
      <svg viewBox="0 0 56 56" fill="none" strokeWidth="5" className="absolute inset-0 -rotate-90">
        <circle cx="28" cy="28" r="25" className="stroke-white/10" />
        {percent > 0 && (
          <circle
            cx="28"
            cy="28"
            r="25"
            pathLength="100"
            strokeDasharray={`${percent} 100`}
            strokeLinecap="round"
            className="draw stroke-emerald-400"
          />
        )}
      </svg>
      <span
        className="count-up text-xs font-semibold tabular-nums text-text-light"
        style={{ '--count': percent } as React.CSSProperties}
      />
    </span>
  );
}
