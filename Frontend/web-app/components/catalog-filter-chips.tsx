import Link from "next/link";
import { clearCatalogFacets, facetLabel, facetLabels, filteredCatalogHref, optionFacets } from "../lib/catalog-facets";
import { rubles } from "./shop";

export function catalogFilterChips(query: URLSearchParams, category?: string, styleName?: string) {
  const chips = optionFacets.flatMap((facet) => [...new Set(query.getAll(facet))].map((value) => {
    const next = new URLSearchParams(query);
    next.delete(facet, value);
    const label = facetLabel(facet, value, styleName);
    return { label, group: facetLabels[facet], href: filteredCatalogHref(category, next) };
  }));
  const min = query.get("priceMin");
  const max = query.get("priceMax");
  if (min !== null || max !== null) {
    const next = new URLSearchParams(query);
    next.delete("priceMin");
    next.delete("priceMax");
    const price = (value: string) => Number.isFinite(Number(value)) ? rubles(Number(value)) : value;
    const label = [min !== null && `от ${price(min)}`, max !== null && `до ${price(max)}`].filter(Boolean).join(" ");
    chips.push({ label, group: "Цена", href: filteredCatalogHref(category, next) });
  }
  return chips;
}

export function CatalogFilterChips({ chips, query, category }: {
  chips: ReturnType<typeof catalogFilterChips>; query: URLSearchParams; category?: string;
}) {
  if (!chips.length) return null;
  return (
    <div className="active-filters">
      <ul className="active-filter-list" aria-label="Активные фильтры">
        {chips.map(({ label, group, href }) => (
          <li key={href}>
            <Link className="active-filter-chip" href={href} scroll={false} aria-label={`Убрать фильтр «${group}: ${label}»`}>
              {label}<span aria-hidden="true">×</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="text-link" href={filteredCatalogHref(category, clearCatalogFacets(query))} scroll={false}>Сбросить всё</Link>
    </div>
  );
}
