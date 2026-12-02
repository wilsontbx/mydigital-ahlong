'use client';

import { type HTMLAttributes, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

interface ScrollRowProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Gap and any extra classes for the row itself. */
  className?: string;
  /**
   * 'tight' (default): items line up with surrounding content, with just enough room for focus rings.
   * 'card': the row runs edge to edge inside a card, padded like the card's content.
   */
  edge?: 'tight' | 'card';
}

const FADE = 24;
const SELECTED = '[aria-pressed="true"], [data-active="true"], [aria-current="true"]';

/**
 * Horizontally scrolling row of chips/pills.
 * - Hidden scrollbar, so overlay scrollbars never cover the items.
 * - Padding on all sides, so focus rings and borders aren't clipped.
 * - Faded edges only where there's more to scroll, as a hint.
 * - Keeps the selected item visible: on mount, and whenever the selection changes to items that
 *   are all out of view (e.g. a category picked automatically).
 * - Arrow buttons for mouse users on hover; touch users swipe.
 */
export default function ScrollRow({ children, className = '', edge = 'tight', ...rest }: ScrollRowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 1);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
  }, []);

  // Scroll only the row (never the page) so `item` sits clear of the faded edges.
  const reveal = useCallback((item: HTMLElement, smooth: boolean) => {
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    const visible = r.left >= box.left + FADE - 1 && r.right <= box.right - FADE + 1;
    if (visible) return;
    const target = el.scrollLeft + (r.left - box.left) - (el.clientWidth - r.width) / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();

    const first = el.querySelector<HTMLElement>(SELECTED);
    if (first) reveal(first, false);

    // Re-reveal when the selection changes and none of the selected items can be seen.
    // Tapping a visible chip (or adding to a multi-select) never moves the row.
    const mo = new MutationObserver(() => {
      const selected = [...el.querySelectorAll<HTMLElement>(SELECTED)];
      if (selected.length === 0) return;
      const box = el.getBoundingClientRect();
      const anyVisible = selected.some((s) => {
        const r = s.getBoundingClientRect();
        return r.right > box.left + FADE && r.left < box.right - FADE;
      });
      if (!anyVisible) reveal(selected[0], true);
      update();
    });
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'data-active', 'aria-current'] });

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { mo.disconnect(); ro.disconnect(); };
  }, [update, reveal]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.75, behavior: 'smooth' });
  };

  const mask = `linear-gradient(to right, ${atStart ? '#000' : 'transparent'}, #000 ${FADE}px, #000 calc(100% - ${FADE}px), ${atEnd ? '#000' : 'transparent'})`;
  const arrow = 'absolute top-1/2 -translate-y-1/2 z-10 h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-fg-2 shadow-md opacity-0 group-hover/scroll:opacity-100 hover:text-fg transition-opacity hidden [@media(pointer:fine)]:flex';

  return (
    <div className="relative group/scroll">
      <div
        ref={ref}
        onScroll={update}
        style={{ maskImage: mask, WebkitMaskImage: mask, scrollPaddingInline: FADE }}
        className={`flex overflow-x-auto overscroll-x-contain no-scrollbar py-1 -my-1 ${
          edge === 'card' ? 'px-4 sm:px-5' : 'px-1 -mx-1'
        } ${className}`}
        {...rest}
      >
        {children}
      </div>
      {!atStart && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => scrollBy(-1)} className={`${arrow} ${edge === 'card' ? 'left-2' : '-left-2'}`}>
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      )}
      {!atEnd && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => scrollBy(1)} className={`${arrow} ${edge === 'card' ? 'right-2' : '-right-2'}`}>
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
