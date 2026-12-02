import { TaxonomyForm } from "./admin-forms";
import { catalogCrumb, PageHeading } from "./shop";
import { categoryPath } from "../lib/catalog-navigation";
import type { Category, Style } from "../lib/contract";
import { listCategories, listStyles } from "../lib/mock-store";
import { requireAdminSession } from "../lib/admin-session";

export async function TaxonomyAdmin({ kind, created }: { kind: "styles" | "categories"; created: boolean }) {
  await requireAdminSession();
  const isCategories = kind === "categories";
  const categories = isCategories ? await listCategories() : [];
  const entries: (Category | Style)[] = isCategories ? categories : await listStyles();
  const title = isCategories ? "Категории" : "Стили";
  return (
    <div className="inner-page admin-content">
      <PageHeading breadcrumbs={[catalogCrumb, { label: "Панель администратора", href: "/admin" }, { label: title }]} title={title} />
      {created && <p className="form-message form-success" role="status">{isCategories ? "Категория создана." : "Стиль создан."}</p>}
      <div className="taxonomy-layout">
        <section className="taxonomy-form" aria-labelledby="create-entry">
          <h2 id="create-entry">{isCategories ? "Новая категория" : "Новый стиль"}</h2>
          <TaxonomyForm kind={kind} categories={categories} />
        </section>
        <section aria-labelledby="existing-entries">
          <h2 id="existing-entries">{isCategories ? "Список категорий" : "Список стилей"}</h2>
          <ul className="taxonomy-list">
            {entries.map((entry) => {
              const parentPath = isCategories ? categoryPath(categories, entry).map(({ name }) => name).join(" / ") : "";
              return <li key={entry.id}>{parentPath && <small>{parentPath}</small>}<strong>{entry.name}</strong><code>{entry.slug}</code></li>;
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
