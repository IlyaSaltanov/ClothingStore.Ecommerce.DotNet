import { catalogHref, facetNames, withQuery } from "./catalog-navigation";
import { genderLabels, seasonLabels } from "./contract";

export const optionFacets = ["size", "color", "style", "gender", "season"] as const;
export type OptionFacet = typeof optionFacets[number];
export type PriceField = "priceMin" | "priceMax";
export type FacetOption = { value: string; label: string; count: number };
export type CatalogFacets = {
  options: Record<OptionFacet, FacetOption[]>;
  priceMin: number | null;
  priceMax: number | null;
};

export const facetLabels = {
  size: "Размер", color: "Цвет", style: "Стиль", gender: "Пол", season: "Сезон",
} satisfies Record<OptionFacet, string>;

export function facetLabel(facet: OptionFacet, value: string, styleName?: string) {
  if (facet === "style") return styleName ?? value;
  if (facet === "gender" && Object.hasOwn(genderLabels, value)) return genderLabels[value as keyof typeof genderLabels];
  if (facet === "season" && Object.hasOwn(seasonLabels, value)) return seasonLabels[value as keyof typeof seasonLabels];
  return value;
}

export function clearCatalogFacets(query: URLSearchParams) {
  const next = new URLSearchParams(query);
  next.delete("page");
  for (const name of facetNames) next.delete(name);
  return next;
}

export function toggleFacet(query: URLSearchParams, name: string, value: string) {
  const next = new URLSearchParams(query);
  if (next.getAll(name).includes(value)) next.delete(name, value);
  else if (name === "style") next.set(name, value);
  else next.append(name, value);
  return next;
}

export function catalogPriceQuery(query: URLSearchParams) {
  return new URLSearchParams([...query].filter(([name]) => name === "priceMin" || name === "priceMax"));
}

export function filteredCatalogHref(category: string | undefined, query: URLSearchParams) {
  const next = new URLSearchParams(query);
  const style = next.get("style");
  next.delete("style");
  next.delete("page");
  return withQuery(catalogHref(style, category), next);
}

const productPlural = new Intl.PluralRules("ru-RU");
const productWords = { zero: "товаров", one: "товар", two: "товара", few: "товара", many: "товаров", other: "товара" };

export function productCount(total: number) {
  return `${total} ${productWords[productPlural.select(total)]}`;
}

export function priceRangeError(query: URLSearchParams) {
  const min = query.get("priceMin");
  const max = query.get("priceMax");
  if ([min, max].some((bound) => bound !== null && (!Number.isFinite(Number(bound)) || Number(bound) < 0))) {
    return "Укажите цену не ниже 0 ₽.";
  }
  if (min && max && Number(min) > Number(max)) return "Цена «от» должна быть меньше или равна цене «до».";
}
