"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export function CatalogViewSelect({ label, options }: {
  label: string; options: { label: string; href: string; selected: boolean }[];
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const selected = options.find((option) => option.selected) ?? options[0];

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const menu = details.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  function closeAndFocus() {
    if (details.current) details.current.open = false;
    summary.current?.focus({ preventScroll: true });
  }

  return (
    <details className="view-select" name="catalog-view" ref={details} onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }} onKeyDown={(event) => {
      if (event.key === "Escape" && details.current?.open) {
        event.stopPropagation();
        closeAndFocus();
      }
    }}>
      <summary ref={summary} className="view-select-trigger">
        <span className="view-select-label">{label}</span>
        <span className="view-select-value">{selected.label}</span>
      </summary>
      <ul className="view-select-options" aria-label={label}>
        {options.map((option) => (
          <li key={option.href}>
            <Link href={option.href} scroll={false} aria-current={option.selected ? "true" : undefined} onNavigate={closeAndFocus}>
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
