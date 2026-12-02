import { redirect } from "next/navigation";
import { catalogHref, getQuery, withQuery, type SearchParams } from "../../lib/catalog-navigation";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = getQuery(await searchParams);
  const path = catalogHref(query.get("style"), query.get("category"));
  query.delete("style");
  query.delete("category");
  redirect(withQuery(path, query));
}
