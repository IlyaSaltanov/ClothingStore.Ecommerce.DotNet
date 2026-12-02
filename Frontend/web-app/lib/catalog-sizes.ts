import type { FacetOption } from "./catalog-facets";

const clothingOrder = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
const aliases: Record<string, string> = { "2XS": "XXS", "2XL": "XXL", XXXL: "3XL" };
const collator = new Intl.Collator("ru", { numeric: true });
const numericSize = /^\d+(?:[.,]\d+)?$/;

function clothingRank(value: string) {
  const size = value.trim().toUpperCase();
  if (size === "ЕДИНЫЙ") return Infinity;
  const rank = clothingOrder.indexOf(aliases[size] ?? size);
  return rank === -1 ? clothingOrder.length : rank;
}

export function groupCatalogSizes(options: FacetOption[], rootCategory?: string) {
  const clothing: FacetOption[] = [];
  const shoes: FacetOption[] = [];

  for (const option of options) {
    const numeric = numericSize.test(option.value.trim());
    const group = rootCategory === "shoes" || (rootCategory !== "clothing" && numeric) ? shoes : clothing;
    group.push(option);
  }

  const compare = (a: FacetOption, b: FacetOption) => collator.compare(a.value, b.value);
  return [
    { label: "Одежда", options: clothing.sort((a, b) => clothingRank(a.value) - clothingRank(b.value) || compare(a, b)) },
    { label: "Обувь", options: shoes.sort((a, b) => {
      const first = a.value.trim();
      const second = b.value.trim();
      return numericSize.test(first) && numericSize.test(second)
        ? Number(first.replace(",", ".")) - Number(second.replace(",", ".")) || compare(a, b)
        : compare(a, b);
    }) },
  ].filter((group) => group.options.length);
}
