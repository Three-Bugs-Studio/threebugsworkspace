import React from 'react';
import Image, { StaticImageData } from 'next/image';
import { cn } from '@threebugs/ui';

interface ScreenProps {
  dark: StaticImageData;
  light: StaticImageData;
  /** What the picture shows, for people who cannot see it. */
  alt: string;
  sizes: string;
  /** For the first picture of the page. */
  priority?: boolean;
  className?: string;
}

/** A photo of the real app in both themes. The browser loads only the one it shows. */
export function Screen({ dark, light, alt, sizes, priority, className }: ScreenProps) {
  return (
    <>
      <Image src={dark} alt={alt} sizes={sizes} priority={priority} className={cn('in-[.light]:hidden', className)} />
      <Image src={light} alt={alt} sizes={sizes} className={cn('hidden in-[.light]:block', className)} />
    </>
  );
}
