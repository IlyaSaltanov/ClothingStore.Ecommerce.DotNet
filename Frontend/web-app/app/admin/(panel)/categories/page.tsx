import { TaxonomyAdmin } from "../../../../components/taxonomy-admin";
import type { SearchParams } from "../../../../lib/catalog-navigation";

export const metadata = { title: "Категории · Панель администратора" };

export default async function AdminCategoriesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TaxonomyAdmin kind="categories" created={(await searchParams).created === "1"} />;
}
