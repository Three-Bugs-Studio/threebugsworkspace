'use client';

import { BrokenPage } from '@/features/errors';
import './globals.css';

/** Takes the place of the whole page, also of the layout, so it brings its own. */
export default function GlobalError(props: { error: Error; reset: () => void }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">
        <BrokenPage {...props} />
      </body>
    </html>
  );
}
