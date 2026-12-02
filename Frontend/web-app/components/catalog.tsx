import Link from "next/link";
import { notFound } from "next/navigation";
import { clearCatalogFacets, productCount } from "../lib/catalog-facets";
import { catalogHref, categoryPath, getQuery, withQuery, type Collection, type SearchParams } from "../lib/catalog-navigation";
import { previewCatalogFilters } from "../lib/catalog-preview";
import { sortLabels } from "../lib/contract";
import { getCatalogView, listCategories, listStyles } from "../lib/mock-store";
import { CatalogCategories } from "./catalog-categories";
import { CatalogFeed } from "./catalog-feed";
import { CatalogFilterChips, catalogFilterChips } from "./catalog-filter-chips";
import { CatalogFilterPanel } from "./catalog-filter-panel";
import { CatalogFilterSidebar } from "./catalog-filter-sidebar";
import { CatalogViewSelect } from "./catalog-view-select";
import { catalogCrumb, PageHeading, type Crumb } from "./shop";

const collections = [
  { label: "Все товары", value: null },
  { label: "Новинки", value: "new" },
  { label: "Популярные", value: "popular" },
] as const;

function CollectionLinks({ path, query, selected }: { path: string; query: URLSearchParams; selected: Collection | null }) {
  return (
    <nav className="collection-tabs" aria-label="Подборки">
      {collections.map(({ label, value }) => {
        const next = new URLSearchParams(query);
        next.delete("page");
        if (value) next.set("collection", value);
        else next.delete("collection");
        return <Link key={label} href={withQuery(path, next)} scroll={false} aria-current={selected === value ? "page" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}

function CatalogSort({ path, query }: { path: string; query: URLSearchParams }) {
  const sort = query.get("sort") ?? "";
  const options = Object.entries({ "": "По умолчанию", ...sortLabels }).map(([value, label]) => {
    const next = new URLSearchParams(query);
    next.delete("page");
    if (value) next.set("sort", value);
    else next.delete("sort");
    return { label, href: withQuery(path, next), selected: value === sort };
  });
  return <CatalogViewSelect label="Сортировка" options={options} />;
}

export async function Catalog({ styleSlug, categorySlug, search }: { styleSlug?: string; categorySlug?: string; search: SearchParams }) {
  const [styles, categories] = await Promise.all([styleSlug ? listStyles() : [], listCategories()]);
  const style = styles.find(({ slug }) => slug === styleSlug);
  const category = categories.find(({ slug }) => slug === categorySlug);
  if ((styleSlug && !style) || (categorySlug && !category)) notFound();

  const query = getQuery(search);
  const collectionParam = query.get("collection");
  const collection = collectionParam === "new" || collectionParam === "popular" ? collectionParam : null;
  const searchTerm = query.get("q")?.trim() ?? "";
  if (!collection) query.delete("collection");
  if (searchTerm) query.set("q", searchTerm);
  else query.delete("q");
  for (const key of ["priceMin", "priceMax", "sort"]) {
    if (query.get(key) === "") query.delete(key);
  }
  query.delete("style");
  query.delete("category");
  query.delete("page");
  query.delete("pageSize");

  const path = catalogHref(styleSlug, categorySlug);
  const selection = new URLSearchParams(query);
  if (styleSlug) selection.set("style", styleSlug);
  const draft = new URLSearchParams(selection);
  draft.delete("page");
  const chips = catalogFilterChips(selection, categorySlug, style?.name);
  const ancestors = category ? categoryPath(categories, category) : [];
  const rootCategory = (ancestors[0] ?? category)?.slug;
  const title = category?.name ?? (searchTerm ? "Результаты поиска" : "Каталог");
  const baseQuery = clearCatalogFacets(query);
  const recoverHref = withQuery(catalogHref(undefined, categorySlug), new URLSearchParams([...query].filter(([key]) => key === "q" || key === "collection")));
  const breadcrumbs: Crumb[] = category ? [{ ...catalogCrumb, href: withQuery(catalogHref(styleSlug), baseQuery) }] : [];
  breadcrumbs.push(...ancestors.map(({ name, slug }) => ({ label: name, href: withQuery(catalogHref(styleSlug, slug), baseQuery) })));
  if (category) breadcrumbs.push({ label: title });

  const { facets, page, error } = await getCatalogView(selection, categorySlug, { collection, search: searchTerm });
  const filterProps = { facets, selection: draft.toString(), category: categorySlug, rootCategory };

  return (
    <div className="shell inner-page catalog-page">
      <PageHeading breadcrumbs={breadcrumbs} title={title} />
      <CollectionLinks path={path} query={query} selected={collection} />
      <div className="catalog-layout">
        <aside className="catalog-sidebar">
          <CatalogCategories categories={categories} active={category} ancestors={ancestors} selection={selection} />
          <CatalogFilterSidebar {...filterProps} />
        </aside>
        <div className="catalog-results">
          <div className="catalog-controls">
            <div className="catalog-toolbar">
              <p className="result-count" role="status">{page && productCount(page.total)}</p>
              <CatalogSort path={path} query={query} />
              <CatalogFilterPanel {...filterProps} activeCount={chips.length} total={page?.total}
                previewAction={previewCatalogFilters.bind(null, categorySlug, collection, searchTerm)} />
            </div>
            <CatalogFilterChips chips={chips} query={selection} category={categorySlug} />
          </div>
          {error && (
            <p className="form-message form-error" role="alert">
              {error} <Link className="text-link" href={recoverHref} scroll={false}>Сбросить настройки каталога</Link>
            </p>
          )}
          {page && (() => {
            const feedQuery = new URLSearchParams(selection);
            if (categorySlug) feedQuery.set("category", categorySlug);
            if (collection) feedQuery.set("collection", collection);
            if (searchTerm) feedQuery.set("q", searchTerm);
            const serializedQuery = feedQuery.toString();

            return page.items.length > 0 ? (
              <CatalogFeed
                key={serializedQuery ? `${path}?${serializedQuery}` : path}
                initialItems={page.items}
                initialPage={page.page}
                total={page.total}
                apiQuery={serializedQuery}
              />
            ) : (
              <div className="empty-state">
                <h2>Товары не найдены</h2>
                <p>{searchTerm ? "Попробуйте изменить запрос или выбрать другую категорию." : "Измените фильтры или выберите другую подборку."}</p>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
