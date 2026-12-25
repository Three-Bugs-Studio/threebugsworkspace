import React from 'react';

export function LandingFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-text-muted sm:px-8">
        <p>&copy; {new Date().getFullYear()} Three Bugs Studio</p>
        <div className="flex gap-6">
          <a href="https://3bstudio.me" className="rounded-md py-2.5 hover:text-text-light">
            3bstudio.me
          </a>
          <a href="https://github.com/Three-Bugs-Studio/threebugsworkspace" className="rounded-md py-2.5 hover:text-text-light">
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
