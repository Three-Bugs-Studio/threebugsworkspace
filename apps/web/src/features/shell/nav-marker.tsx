'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Glides to the link of the open page. The nav around it must be positioned. */
export function NavMarker() {
  const pathname = usePathname();
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const span = marker.current!;
    const nav = span.parentElement!;
    const place = () => {
      const link = nav.querySelector<HTMLElement>('[aria-current=page]');
      span.hidden = !link;
      if (link) span.style.translate = `0 ${link.offsetTop}px`;
    };
    place();
    // The links at the bottom move with the height of the window.
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <span
      ref={marker}
      aria-hidden
      className="absolute inset-x-0 top-0 h-10 rounded-md bg-white/10 before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-brand-orange motion-safe:transition-[translate] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
    />
  );
}
