"use client";

import { useId, useMemo, useState } from "react";

/**
 * A dropdown you can type into: the list narrows as you search. When nothing
 * matches it suggests `fallback` (e.g. "Others") instead of leaving a dead end.
 * Keyboard: ArrowUp/Down to move, Enter to pick, Escape to close.
 *
 * Controlled by `value` (the chosen option's text, "" for none). When `name` is
 * given a hidden input carries the value, so it also works inside a plain
 * <form action> that reads FormData.
 */
export function SearchableSelect({
  id,
  name,
  value,
  onChange,
  options,
  fallback,
  placeholder = "Search…",
  invalid,
  describedBy,
  className,
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  /** Offered when the search matches nothing. Must be one of `options`. */
  fallback?: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [query, setQuery] = useState<string | null>(null); // null = show the chosen value
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = (query ?? "").trim().toLowerCase();
  const matches = useMemo(() => (q ? options.filter((o) => o.toLowerCase().includes(q)) : [...options]), [options, q]);
  const noMatch = q !== "" && matches.length === 0;
  // What the list shows: the matches, or the single fallback suggestion.
  const rows = noMatch && fallback ? [fallback] : matches;

  function pick(option: string) {
    onChange(option);
    setQuery(null);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(rows.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      if (open && rows[active]) {
        e.preventDefault(); // never submit the surrounding form from the list
        pick(rows[active]);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.stopPropagation(); // don't also close a modal this sits in
        setOpen(false);
        setQuery(null);
      }
    }
  }

  return (
    <div className="relative">
      {name && <input type="hidden" name={name} value={value} />}
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && rows[active] ? `${uid}-opt-${active}` : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder={placeholder}
        value={query ?? value}
        onFocus={() => {
          setOpen(true);
          setActive(Math.max(0, options.indexOf(value)));
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          setQuery(null);
        }}
        onKeyDown={onKeyDown}
        className={className}
      />
      {/* Chevron: a hint that this is a list, not free text. */}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d="m6 9 6 6 6-6" />
      </svg>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 max-h-60 overflow-auto rounded-[10px] border border-sand-2 bg-white py-1 shadow-elevated"
        >
          {noMatch && (
            <li role="presentation" className="px-3 py-1.5 text-[11.5px] font-medium text-taupe">
              No match for “{query?.trim()}”.{fallback ? ` Choose ${fallback} and type the name.` : ""}
            </li>
          )}
          {rows.map((o, i) => (
            <li
              key={o}
              id={`${uid}-opt-${i}`}
              role="option"
              aria-selected={o === value}
              // mousedown, not click: the input's blur would close the list first.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-[13px] font-medium text-navy ${i === active ? "bg-sand-3" : ""} ${o === value ? "font-bold" : ""}`}
            >
              {o}
            </li>
          ))}
          {rows.length === 0 && <li role="presentation" className="px-3 py-2 text-[12px] text-taupe">Nothing to show.</li>}
        </ul>
      )}
    </div>
  );
}
