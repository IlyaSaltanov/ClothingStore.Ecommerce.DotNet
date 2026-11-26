import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { genderLabels, seasonLabels, sortLabels } from "../lib/contract";
import type { CatalogFilters, Category, Style } from "../lib/contract";
import { catalogHref, categoryPath, facetNames, getQuery, withQuery, type Collection, type SearchParams } from "../lib/catalog-navigation";
import { getCatalogFilters, listCategories, listProducts, listStyles, MockError } from "../lib/mock-store";
import { catalogCrumb, PageHeading, Pagination, ProductGrid, type Crumb } from "./shop";
import { CatalogFilterPanel } from "./catalog-filter-panel";
import { CatalogViewSelect } from "./catalog-view-select";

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

function StyleSection({ styles, active, query }: { styles: Style[]; active?: Style; query: URLSearchParams }) {
  const links = (
    <ul className="scope-list">
      <li><Link aria-current={!active ? "page" : undefined} href={withQuery("/", query)}>Все стили</Link></li>
      {styles.map(({ id, name, slug }) => (
        <li key={id}><Link aria-current={active?.id === id ? "page" : undefined} href={withQuery(catalogHref(slug), query)}>{name}</Link></li>
      ))}
    </ul>
  );
  return (
    <div className="scope-section">
      <div className="scope-desktop"><h2>Стиль</h2>{links}</div>
      <details className="scope-mobile" key={active?.id ?? "all"}>
        <summary>Стиль <span>{active?.name ?? "Все стили"}</span></summary>
        {links}
      </details>
    </div>
  );
}

const categoryMotion = { "category-forward": "category-forward", "category-back": "category-back", default: "none" };

function CategorySection({ categories, style, active, parent, query }: {
  categories: Category[]; style?: string; active?: Category; parent?: Category; query: URLSearchParams;
}) {
  const children = categories.filter(({ parentId }) => (parentId ?? null) === (active?.id ?? null));
  const href = (slug?: string) => withQuery(catalogHref(style, slug), query);
  return (
    <div className="scope-section category-section">
      <h2>Категории</h2>
      <ViewTransition key={active?.id ?? "all"} name="catalog-category" default="none" share={categoryMotion}>
        <div className="category-level">
          {active && (
            <Link className="category-back" href={href(parent?.slug)} transitionTypes={["category-back"]} scroll={false}>
              {parent?.name ?? "Все категории"}
            </Link>
          )}
          <ul className="scope-list category-list">
            {active && <li><span className="category-current" aria-current="page">{active.name}</span></li>}
            {children.map(({ id, slug, name }) => (
              <li key={id}>
                <Link href={href(slug)} transitionTypes={["category-forward"]} scroll={false}>{name}</Link>
              </li>
            ))}
          </ul>
        </div>
      </ViewTransition>
    </div>
  );
}

function FilterGroup({ name, title, options, query }: { name: string; title: string; options: [string, string][]; query: URLSearchParams }) {
  if (!options.length) return null;
  const selected = query.getAll(name);
  return (
    <fieldset className="filter-group">
      <legend>{title}</legend>
      <div className="filter-options">
        {options.map(([value, label]) => (
          <label className="check-label" key={value}>
            <input type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)} /> <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const productPlural = new Intl.PluralRules("ru-RU");
const productWords = { zero: "товаров", one: "товар", two: "товара", few: "товара", many: "товаров", other: "товара" };

function CatalogControls({ path, filters, query, baseQuery, total, pageSize, error }: {
  path: string; filters: CatalogFilters; query: URLSearchParams; baseQuery: URLSearchParams; total?: number; pageSize?: number; error?: string;
}) {
  const activeCount = facetNames.filter((key) => query.has(key)).length
    - Number(query.has("priceMin") && query.has("priceMax"));
  const sizes = [8, 12, 24, 48];
  if (pageSize && !sizes.includes(pageSize)) sizes.push(pageSize);
  const viewOptions = (name: string, options: [string, string][], defaultValue: string, selectedValue = query.get(name) ?? defaultValue) => options.map(([value, label]) => {
    const next = new URLSearchParams(query);
    next.delete("page");
    if (value === defaultValue) next.delete(name);
    else next.set(name, value);
    return { label, href: withQuery(path, next), selected: value === selectedValue };
  });

  return (
    <div className="catalog-controls">
      <div className="catalog-toolbar">
        <p className="result-count" role="status">{total !== undefined && `${total} ${productWords[productPlural.select(total)]}`}</p>
        <CatalogFilterPanel activeCount={activeCount} path={path} baseQuery={baseQuery.toString()} queryKey={query.toString()}>
          <FilterGroup name="gender" title="Пол" options={filters.genders.map((gender) => [gender, genderLabels[gender]])} query={query} />
          <FilterGroup name="size" title="Размер" options={filters.sizes.map((size) => [size, size])} query={query} />
          <FilterGroup name="color" title="Цвет" options={filters.colors.map((color) => [color, color])} query={query} />
          <FilterGroup name="season" title="Сезон" options={filters.seasons.map((season) => [season, seasonLabels[season]])} query={query} />
          {filters.priceMin != null && filters.priceMax != null ? (
            <fieldset className="filter-group">
              <legend>Цена</legend>
              <div className="price-range">
                <label>От, ₽<input name="priceMin" type="number" min="0" step="any" placeholder={String(filters.priceMin)} defaultValue={query.get("priceMin") ?? ""} /></label>
                <label>До, ₽<input name="priceMax" type="number" min="0" step="any" placeholder={String(filters.priceMax)} defaultValue={query.get("priceMax") ?? ""} /></label>
              </div>
            </fieldset>
          ) : <p className="filter-empty">В этой подборке пока нет доступных фильтров.</p>}
        </CatalogFilterPanel>
        <CatalogViewSelect label="Сортировка" options={viewOptions("sort", [["", "По умолчанию"], ...Object.entries(sortLabels)], "")} />
        <CatalogViewSelect label="На странице" options={viewOptions("pageSize", sizes.sort((first, second) => first - second).map((size) => [String(size), String(size)]), "24", String(pageSize ?? 24))} />
      </div>
      {error && <p className="form-message form-error" role="alert">{error} <Link className="text-link" href={withQuery(path, new URLSearchParams([...query].filter(([key]) => key === "q" || key === "collection")))} scroll={false}>Сбросить настройки каталога</Link></p>}
    </div>
  );
}

export async function Catalog({ styleSlug, categorySlug, search }: { styleSlug?: string; categorySlug?: string; search: SearchParams }) {
  const [styles, allCategories] = await Promise.all([listStyles(), listCategories()]);
  const style = styles.find(({ slug }) => slug === styleSlug);
  const category = allCategories.find(({ slug }) => slug === categorySlug);
  if ((styleSlug && !style) || (categorySlug && !category)) notFound();
  const path = catalogHref(styleSlug, categorySlug);
  const ancestors = category ? categoryPath(allCategories, category) : [];
  const visibleCategories = style ? await listCategories(style.slug) : allCategories;
  if (category && !visibleCategories.some(({ id }) => id === category.id)) {
    const missing = [...ancestors, category];
    const visibleIds = new Set(visibleCategories.map(({ id }) => id));
    visibleCategories.push(...missing.filter(({ id }) => !visibleIds.has(id)));
  }

  const query = getQuery(search);
  const collectionParam = query.get("collection");
  const collection = collectionParam === "new" || collectionParam === "popular" ? collectionParam : null;
  const searchTerm = query.get("q")?.trim() ?? "";
  const isRoot = !style && !category;
  if (!collection) query.delete("collection");
  if (searchTerm) query.set("q", searchTerm);
  else query.delete("q");
  for (const key of ["priceMin", "priceMax", "sort", "pageSize"]) {
    if (query.get(key) === "") query.delete(key);
  }
  query.delete("style");
  query.delete("category");
  const baseQuery = new URLSearchParams(query);
  baseQuery.delete("page");
  for (const facet of facetNames) baseQuery.delete(facet);
  const title = category?.name ?? style?.name ?? (searchTerm ? "Результаты поиска" : "Каталог");
  const breadcrumbs: Crumb[] = isRoot ? [] : [{ ...catalogCrumb, href: withQuery(catalogCrumb.href, baseQuery) }];
  if (style && category) breadcrumbs.push({ label: style.name, href: withQuery(catalogHref(style.slug), baseQuery) });
  breadcrumbs.push(...ancestors.map(({ name, slug }) => ({ label: name, href: withQuery(catalogHref(styleSlug, slug), baseQuery) })));
  if (!isRoot) breadcrumbs.push({ label: title });

  return (
    <div className="shell inner-page catalog-page">
      <PageHeading breadcrumbs={breadcrumbs} title={title} />
      <CollectionLinks path={path} query={query} selected={collection} />
      <div className="catalog-layout">
        <nav className="catalog-scope" aria-label="Разделы каталога">
          <StyleSection styles={styles} active={style} query={baseQuery} />
          <CategorySection categories={visibleCategories} style={styleSlug} active={category} parent={ancestors.at(-1)} query={baseQuery} />
        </nav>
        <div className="catalog-results">
          <FilteredResults path={path} query={query} baseQuery={baseQuery} style={styleSlug} category={categorySlug} collection={collection} searchTerm={searchTerm} />
        </div>
      </div>
    </div>
  );
}

async function FilteredResults({ path, query, baseQuery, style, category, collection, searchTerm }: {
  path: string; query: URLSearchParams; baseQuery: URLSearchParams; style?: string; category?: string; collection: Collection | null; searchTerm: string;
}) {
  const apiQuery = new URLSearchParams(query);
  if (style) apiQuery.set("style", style);
  if (category) apiQuery.set("category", category);
  const selection = { collection, search: searchTerm };
  const [filters, result] = await Promise.all([
    getCatalogFilters(style, category, selection),
    listProducts(apiQuery, undefined, selection).then((page) => ({ page, error: undefined })).catch((error: unknown) => {
      if (!(error instanceof MockError)) throw error;
      return { page: undefined, error: error.message };
    }),
  ]);

  return (
    <>
      <CatalogControls path={path} filters={filters} query={query} baseQuery={baseQuery} total={result.page?.total} pageSize={result.page?.pageSize} error={result.error} />
      {result.page && (
        <>
          {result.page.items.length > 0 ? <ProductGrid products={result.page.items} /> : (
            <div className="empty-state">
              <h2>{result.page.total ? "На этой странице нет товаров" : "Товары не найдены"}</h2>
              {result.page.total ? <Link className="button button-outline" href={withQuery(path, new URLSearchParams([...query].filter(([key]) => key !== "page")))}>К началу списка</Link> : (
                <>
                  <p>{searchTerm ? "Попробуйте изменить запрос или выбрать другую категорию." : "Измените фильтры или выберите другую подборку."}</p>
                  {facetNames.some((key) => query.has(key)) && <Link className="button button-outline" href={withQuery(path, baseQuery)} scroll={false}>Сбросить фильтры</Link>}
                </>
              )}
            </div>
          )}
          <Pagination {...result.page} href={(page) => {
            const next = new URLSearchParams(query);
            if (page === 1) next.delete("page");
            else next.set("page", String(page));
            return withQuery(path, next);
          }} />
        </>
      )}
    </>
  );
}
