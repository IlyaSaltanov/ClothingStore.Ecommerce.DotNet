"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useOptimistic, useState, useTransition } from "react";
import { catalogPriceQuery, filteredCatalogHref, priceRangeError, toggleFacet, type CatalogFacets } from "../lib/catalog-facets";
import { CatalogFilterFields, CatalogPriceFields } from "./catalog-filter-fields";

function SidebarPrice({ facets, applied, update }: {
  facets: CatalogFacets; applied: string; update: (prices: URLSearchParams) => void;
}) {
  const [source, setSource] = useState(applied);
  const [draft, setDraft] = useState(applied);
  if (source !== applied) {
    setSource(applied);
    setDraft(applied);
  }
  const query = new URLSearchParams(draft);
  const error = priceRangeError(query);
  const send = useEffectEvent((prices: string) => update(new URLSearchParams(prices)));

  useEffect(() => {
    if (draft === applied || error) return;
    const timer = setTimeout(() => send(draft), 350);
    return () => clearTimeout(timer);
  }, [applied, draft, error]);

  return <CatalogPriceFields facets={facets} query={query} error={error} change={(name, value) => {
    if (value) query.set(name, value);
    else query.delete(name);
    setDraft(query.toString());
  }} />;
}

export function CatalogFilterSidebar({ facets, selection, category, rootCategory }: {
  facets: CatalogFacets; selection: string; category?: string; rootCategory?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(selection);
  const query = new URLSearchParams(optimistic);

  function navigate(next: URLSearchParams) {
    startTransition(() => {
      setOptimistic(next.toString());
      router.push(filteredCatalogHref(category, next), { scroll: false });
    });
  }

  return (
    <div className="catalog-sidebar-filters" aria-label="Фильтры" role="group">
      <CatalogFilterFields facets={facets} query={query} rootCategory={rootCategory} showCounts={!pending} toggle={(name, value) => navigate(toggleFacet(query, name, value))}>
        <SidebarPrice facets={facets} applied={catalogPriceQuery(query).toString()} update={(prices) => {
          const next = new URLSearchParams(query);
          next.delete("priceMin");
          next.delete("priceMax");
          for (const [name, value] of prices) next.set(name, value);
          navigate(next);
        }} />
      </CatalogFilterFields>
    </div>
  );
}
