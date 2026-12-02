'use client';

import {
  type CSSProperties, type KeyboardEvent, type ReactNode,
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
} from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  /** Secondary text, e.g. a currency's full name. */
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

interface SelectProps<T extends string> {
  value: T | '';
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  /** Pair with a <label htmlFor> for the accessible name. */
  id?: string;
  'aria-label'?: string;
  /** Small inline trigger that shows only the icon and label (no hint). */
  compact?: boolean;
  className?: string;
  disabled?: boolean;
}

const GAP = 4;
const EDGE = 8;
/** Pre-measurement state: fixed and invisible, so the menu never lands in the page flow. */
const HIDDEN: CSSProperties = { position: 'fixed', top: 0, left: 0, visibility: 'hidden' };

/**
 * Custom dropdown following the WAI-ARIA "select-only combobox" pattern: focus stays on the
 * trigger and the highlighted option is announced via aria-activedescendant. The menu is
 * portalled with fixed positioning so cards with overflow-hidden can't clip it.
 */
export default function Select<T extends string>({
  value, onChange, options, placeholder = 'Select…', id, compact, className = '', disabled,
  'aria-label': ariaLabel,
}: SelectProps<T>) {
  const autoId = useId();
  const triggerId = id || `${autoId}-trigger`;
  const listId = `${autoId}-list`;
  const optionId = (i: number) => `${autoId}-opt-${i}`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: '', timer: 0 });

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [style, setStyle] = useState<CSSProperties>(HIDDEN);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const enabledFrom = (start: number, step: 1 | -1) => {
    for (let i = start; i >= 0 && i < options.length; i += step) {
      if (!options[i].disabled) return i;
    }
    return -1;
  };

  const openMenu = (highlight?: number) => {
    if (disabled) return;
    setActive(highlight ?? (selectedIndex >= 0 ? selectedIndex : enabledFrom(0, 1)));
    setStyle(HIDDEN);
    setOpen(true);
  };

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const choose = (i: number) => {
    const opt = options[i];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    close();
  };

  // Place the menu under the trigger (or above when there's no room), kept inside the viewport.
  const position = useCallback(() => {
    const trigger = triggerRef.current, menu = menuRef.current;
    if (!trigger || !menu) return;
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const menuH = Math.min(menu.scrollHeight, 288);
    const below = vh - r.bottom - GAP - EDGE;
    const above = r.top - GAP - EDGE;
    const flip = below < Math.min(menuH, 200) && above > below;
    const width = Math.max(r.width, menu.offsetWidth);
    const left = Math.max(EDGE, Math.min(r.left, vw - EDGE - width));
    setStyle({
      position: 'fixed',
      left,
      minWidth: r.width,
      maxWidth: vw - EDGE * 2,
      maxHeight: Math.max(120, Math.min(288, flip ? above : below)),
      ...(flip ? { bottom: vh - r.top + GAP } : { top: r.bottom + GAP }),
    });
  }, []);

  useLayoutEffect(() => {
    if (open) position();
  }, [open, position]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !menuRef.current?.contains(t)) close(false);
    };
    const onScroll = (e: Event) => {
      if (e.target !== menuRef.current) position();
    };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, close, position]);

  // Keep the highlighted option visible by scrolling the menu itself. (scrollIntoView would
  // also scroll the page, which jumped the whole screen when the menu opened.)
  useEffect(() => {
    const menu = menuRef.current;
    if (!open || active < 0 || !menu) return;
    const el = menu.children[active] as HTMLElement | undefined;
    if (!el) return;
    if (el.offsetTop < menu.scrollTop) {
      menu.scrollTop = el.offsetTop - 4;
    } else if (el.offsetTop + el.offsetHeight > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = el.offsetTop + el.offsetHeight - menu.clientHeight + 4;
    }
  }, [open, active, style]);

  // Jump to the next option starting with the typed letters, like a native select.
  const handleTypeahead = (key: string) => {
    const ta = typeahead.current;
    window.clearTimeout(ta.timer);
    ta.text += key.toLowerCase();
    ta.timer = window.setTimeout(() => { ta.text = ''; }, 500);
    const start = ta.text.length === 1 ? active + 1 : Math.max(active, 0);
    const order = [...options.keys()].map((k) => (k + start) % options.length);
    const hit = order.find((i) => !options[i].disabled && options[i].label.toLowerCase().startsWith(ta.text));
    if (hit === undefined) return;
    if (open) setActive(hit); else choose(hit);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const { key } = e;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        e.preventDefault();
        openMenu(key === 'ArrowUp' && selectedIndex < 0 ? enabledFrom(options.length - 1, -1) : undefined);
      } else if (key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        handleTypeahead(key);
      }
      return;
    }
    switch (key) {
      case 'ArrowDown': e.preventDefault(); setActive((i) => { const n = enabledFrom(i + 1, 1); return n < 0 ? i : n; }); break;
      case 'ArrowUp': e.preventDefault(); setActive((i) => { const n = enabledFrom(i - 1, -1); return n < 0 ? i : n; }); break;
      case 'Home': e.preventDefault(); setActive(enabledFrom(0, 1)); break;
      case 'End': e.preventDefault(); setActive(enabledFrom(options.length - 1, -1)); break;
      case 'Enter':
      case ' ': e.preventDefault(); choose(active); break;
      // Don't let Escape also close a surrounding modal
      case 'Escape': e.preventDefault(); e.stopPropagation(); close(); break;
      case 'Tab': close(false); break;
      default:
        if (key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) handleTypeahead(key);
    }
  };

  const chevron = (
    <svg
      className={`shrink-0 h-4 w-4 text-fg-muted transition-transform ${open ? 'rotate-180' : ''}`}
      fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
    </svg>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        className={
          compact
            ? `inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface pl-2.5 pr-2 py-1.5 text-sm font-semibold text-fg hover:bg-surface-hover transition-colors focus-ring disabled:opacity-50 ${className}`
            : `field flex items-center gap-2 text-left hover:border-fg-subtle disabled:opacity-50 ${open ? '!border-accent-line' : ''} ${className}`
        }
      >
        <span className="flex-1 min-w-0 flex items-center gap-2 truncate">
          {selected ? (
            <>
              {selected.icon && <span className="shrink-0" aria-hidden>{selected.icon}</span>}
              <span className="truncate">{selected.label}</span>
              {!compact && selected.hint && <span className="truncate text-fg-muted font-normal">{selected.hint}</span>}
            </>
          ) : (
            <span className="truncate text-fg-subtle font-normal">{placeholder}</span>
          )}
        </span>
        {chevron}
      </button>

      {open && createPortal(
        <ul
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-labelledby={triggerId}
          tabIndex={-1}
          style={style}
          className="z-[60] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1 shadow-xl shadow-black/10 outline-none"
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={optionId(i)}
                role="option"
                aria-selected={isSelected}
                aria-disabled={o.disabled || undefined}
                onPointerMove={() => !o.disabled && active !== i && setActive(i)}
                // Keep focus on the trigger so keyboard navigation continues to work
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm cursor-pointer select-none ${
                  o.disabled ? 'opacity-40 cursor-not-allowed' : ''
                } ${i === active ? 'bg-surface-hover' : ''} ${isSelected ? 'text-accent font-semibold' : 'text-fg'}`}
              >
                {o.icon && <span className="shrink-0" aria-hidden>{o.icon}</span>}
                <span className="flex-1 min-w-0 whitespace-nowrap">
                  {o.label}
                  {o.hint && <span className={`ml-2 font-normal ${isSelected ? 'text-accent/80' : 'text-fg-muted'}`}>{o.hint}</span>}
                </span>
                <svg
                  className={`shrink-0 h-4 w-4 ${isSelected ? '' : 'invisible'}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </li>
            );
          })}
        </ul>,
        document.body,
      )}
    </>
  );
}
