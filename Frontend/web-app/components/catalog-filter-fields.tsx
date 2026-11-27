import type { ReactNode } from "react";
import { catalogSwatch } from "../lib/catalog-colors";
import { facetLabels, optionFacets, type CatalogFacets, type FacetOption, type OptionFacet, type PriceField } from "../lib/catalog-facets";
import { groupCatalogSizes } from "../lib/catalog-sizes";

function FilterOption({ name, option, checked, showCounts, toggle }: {
  name: OptionFacet; option: FacetOption; checked: boolean; showCounts: boolean; toggle: (name: OptionFacet, value: string) => void;
}) {
  return (
    <label className={name === "size" ? "size-option" : "filter-option"} data-count-pending={!showCounts || undefined}>
      <input type="checkbox" name={name} value={option.value} checked={checked} disabled={showCounts && option.count === 0 && !checked} onChange={() => toggle(name, option.value)} />
      {name === "color" && <span className="color-swatch" style={{ background: catalogSwatch(option.value) }} aria-hidden="true" />}
      <span>{option.label}</span>
      <small aria-hidden="true">{option.count}</small>
    </label>
  );
}

export function CatalogFilterFields({ facets, query, rootCategory, showCounts, toggle, children }: {
  facets: CatalogFacets; query: URLSearchParams; rootCategory?: string; showCounts: boolean;
  toggle: (name: OptionFacet, value: string) => void; children: ReactNode;
}) {
  return (
    <>
      {optionFacets.map((name) => {
        const options = facets.options[name];
        if (!options.length) return null;
        const selected = query.getAll(name);
        const renderOption = (option: FacetOption) => (
          <FilterOption key={option.value} name={name} option={option} checked={selected.includes(option.value)} showCounts={showCounts} toggle={toggle} />
        );
        const sizes = name === "size" ? groupCatalogSizes(options, rootCategory) : null;
        return (
          <fieldset className="filter-group" key={name}>
            <legend>{facetLabels[name]}</legend>
            {sizes ? sizes.map(({ label, options }) => (
              <div className="size-group" key={label}>
                {sizes.length > 1 && <p>{label}</p>}
                <div className="size-options">{options.map(renderOption)}</div>
              </div>
            )) : <div className="filter-options">{options.map(renderOption)}</div>}
          </fieldset>
        );
      })}
      {children}
    </>
  );
}

export function CatalogPriceFields({ facets, query, error, change }: {
  facets: CatalogFacets; query: URLSearchParams; error?: string; change: (name: PriceField, value: string) => void;
}) {
  if (facets.priceMin === null && !query.has("priceMin") && !query.has("priceMax")) return null;
  return (
    <fieldset className="filter-group">
      <legend>Цена</legend>
      <div className="price-range">
        <label>От, ₽<input type="number" name="priceMin" min="0" step="any" placeholder={facets.priceMin?.toString()} value={query.get("priceMin") ?? ""} aria-invalid={Boolean(error) || undefined} onChange={(event) => change("priceMin", event.target.value)} /></label>
        <label>До, ₽<input type="number" name="priceMax" min="0" step="any" placeholder={facets.priceMax?.toString()} value={query.get("priceMax") ?? ""} aria-invalid={Boolean(error) || undefined} onChange={(event) => change("priceMax", event.target.value)} /></label>
      </div>
      {error && <p className="price-range-error" role="alert">{error}</p>}
    </fieldset>
  );
}
