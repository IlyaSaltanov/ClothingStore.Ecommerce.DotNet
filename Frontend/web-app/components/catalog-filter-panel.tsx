"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { clearCatalogFacets, filteredCatalogHref, priceRangeError, productCount, toggleFacet, type CatalogFacets } from "../lib/catalog-facets";
import { CatalogFilterFields, CatalogPriceFields } from "./catalog-filter-fields";

type Preview = { facets: CatalogFacets; total?: number };

export function CatalogFilterPanel({ activeCount, category, rootCategory, selection, facets, total, previewAction }: {
  activeCount: number; category?: string; rootCategory?: string; selection: string;
  facets: CatalogFacets; total?: number; previewAction: (selection: string) => Promise<Preview>;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(selection);
  const [result, setResult] = useState<(Preview & { selection: string }) | null>(null);
  const id = useId();
  const query = new URLSearchParams(draft);
  const error = priceRangeError(query);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.documentElement.style.removeProperty("--filter-scrollbar");
    };
  }, [open]);

  useEffect(() => {
    if (!open || draft === selection || error) return;
    let current = true;
    const timer = setTimeout(() => {
      previewAction(draft).then((data) => {
        if (current) setResult({ ...data, selection: draft });
      }).catch(() => {
        if (current) setResult({ facets, selection: draft });
      });
    }, 180);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [draft, error, facets, open, previewAction, selection]);

  function openDrawer() {
    setDraft(selection);
    setResult(null);
    const root = document.documentElement;
    root.style.setProperty("--filter-scrollbar", `${window.innerWidth - root.clientWidth}px`);
    dialog.current?.showModal();
    setOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (error) return;
    dialog.current?.close();
    if (draft !== selection) router.push(filteredCatalogHref(category, query), { scroll: false });
  }

  const reset = clearCatalogFacets(query).toString();
  const current = draft === selection ? { facets, total } : result?.selection === draft ? result : undefined;

  return (
    <>
      <button type="button" className="button button-outline facet-toggle" aria-haspopup="dialog" aria-controls={id} aria-expanded={open} onClick={openDrawer}>
        <span className="facet-icon" aria-hidden="true" />
        Фильтры{activeCount > 0 && <span className="facet-count">{activeCount}</span>}
      </button>
      <dialog
        id={id}
        ref={dialog}
        className="filter-drawer"
        aria-labelledby={`${id}-title`}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onClose={() => setOpen(false)}
      >
        <form className="filter-form" onSubmit={submit}>
          <header className="filter-heading">
            <h2 id={`${id}-title`}>Фильтры</h2>
            <button type="button" className="filter-close" aria-label="Закрыть фильтры" onClick={() => dialog.current?.close()}>×</button>
          </header>
          <div className="filter-body">
            <CatalogFilterFields facets={current?.facets ?? facets} query={query} rootCategory={rootCategory} showCounts={current?.total !== undefined}
              toggle={(name, value) => setDraft(toggleFacet(query, name, value).toString())}>
              <CatalogPriceFields facets={facets} query={query} error={error} change={(name, value) => {
                if (value) query.set(name, value);
                else query.delete(name);
                setDraft(query.toString());
              }} />
            </CatalogFilterFields>
          </div>
          <div className="filter-actions">
            <button type="button" className="text-link" disabled={draft === reset} onClick={() => setDraft(reset)}>Сбросить всё</button>
            <button className="button button-blue" type="submit" aria-live="polite" disabled={Boolean(error)}>
              Показать {current?.total === undefined ? "товары" : productCount(current.total)}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
