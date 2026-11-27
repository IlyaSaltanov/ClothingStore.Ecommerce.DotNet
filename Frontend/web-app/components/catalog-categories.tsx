import Link from "next/link";
import { filteredCatalogHref } from "../lib/catalog-facets";
import type { Category } from "../lib/contract";

const preferredOrder = ["clothing", "shoes", "accessories"];

export function CatalogCategories({ categories, active, ancestors, selection }: {
  categories: Category[]; active?: Category; ancestors: Category[]; selection: URLSearchParams;
}) {
  const order = (slug: string) => {
    const index = preferredOrder.indexOf(slug);
    return index === -1 ? preferredOrder.length : index;
  };
  const roots = categories.filter(({ parentId }) => !parentId).sort((a, b) => order(a.slug) - order(b.slug));
  const branch = active ? [...ancestors, active] : [];
  const renderCategory = ({ id, slug, name }: Category) => (
    <li key={id}>
      <Link href={filteredCatalogHref(slug, selection)} scroll={false}
        aria-current={active?.id === id ? "page" : undefined} data-ancestor={ancestors.some((item) => item.id === id) || undefined}>
        {name}
      </Link>
    </li>
  );

  return (
    <nav className="catalog-categories" aria-label="Категории">
      <h2>Категории</h2>
      <ul className="category-list">
        <li><Link href={filteredCatalogHref(undefined, selection)} scroll={false} aria-current={!active ? "page" : undefined}>Все категории</Link></li>
        {roots.map(renderCategory)}
      </ul>
      {branch.map(({ id, name }) => {
        const children = categories.filter(({ parentId }) => parentId === id);
        return children.length > 0 && <ul key={id} className="category-list category-children" aria-label={name}>{children.map(renderCategory)}</ul>;
      })}
    </nav>
  );
}
