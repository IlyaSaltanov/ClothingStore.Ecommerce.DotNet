import { TaxonomyAdmin } from "../../../../components/taxonomy-admin";
import type { SearchParams } from "../../../../lib/catalog-navigation";

export const metadata = { title: "Стили · Панель администратора" };

export default async function AdminStylesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TaxonomyAdmin kind="styles" created={(await searchParams).created === "1"} />;
}
