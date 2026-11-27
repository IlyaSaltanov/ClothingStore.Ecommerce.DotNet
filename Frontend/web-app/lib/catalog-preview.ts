"use server";

import { facetNames, type Collection } from "./catalog-navigation";
import { getCatalogView } from "./mock-store";

export async function previewCatalogFilters(category: string | undefined, collection: Collection | null, search: string, selection: string) {
  const query = new URLSearchParams(selection);
  for (const name of new Set(query.keys())) {
    if (!facetNames.some((facet) => facet === name)) query.delete(name);
  }
  query.set("pageSize", "1");
  const { facets, page } = await getCatalogView(query, category, { collection, search });
  return { facets, total: page?.total };
}
