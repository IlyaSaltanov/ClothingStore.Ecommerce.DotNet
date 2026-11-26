"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";

export function SearchForm({ query = "" }: { query?: string }) {
  return (
    <Form action="/" className="catalog-search" role="search" aria-label="Поиск по каталогу">
      <input key={query} type="search" name="q" defaultValue={query} aria-label="Поиск по каталогу" placeholder="Поиск по каталогу" />
      <button type="submit" aria-label="Найти"><span className="search-icon" aria-hidden="true" /></button>
    </Form>
  );
}

export function CatalogSearch() {
  const query = useSearchParams().get("q")?.trim();
  return <SearchForm query={query} />;
}
