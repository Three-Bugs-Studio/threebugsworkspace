import React from 'react';
import ReactMarkdown from 'react-markdown';

/** HTML in the text is shown as text, and only web addresses become links or images. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="space-y-2 break-words text-sm [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_code]:rounded-sm [&_code]:bg-white/10 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:border [&_pre]:border-line [&_pre]:bg-bg-dark [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown
        components={{
          a: ({ href, children: text }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-brand-orange underline underline-offset-2"
            >
              {text}
            </a>
          ),
          img: ({ src, alt }) =>
            typeof src === 'string' && src.startsWith('https://') ? (
              <img src={src} alt={alt ?? ''} loading="lazy" referrerPolicy="no-referrer" className="max-h-80 max-w-full" />
            ) : (
              <>{alt}</>
            ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
