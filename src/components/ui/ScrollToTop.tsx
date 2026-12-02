'use client';

import { useEffect, useState } from 'react';

/**
 * Floating "back to top" button, shown once you've scrolled a screen or so down a long page.
 * `className` places it — e.g. above a floating add button on mobile.
 */
export default function ScrollToTop({ className = 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5' }: { className?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className={`fixed z-30 h-11 w-11 rounded-full border border-line-strong bg-surface/95 backdrop-blur text-fg-2 shadow-lg flex items-center justify-center transition-all duration-200 hover:text-fg focus-ring ${
        show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
      } ${className}`}
    >
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
      </svg>
    </button>
  );
}
