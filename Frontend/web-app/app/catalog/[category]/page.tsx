import { Catalog } from "../../../components/catalog";
import type { SearchParams } from "../../../lib/catalog-navigation";
import { listCategories } from "../../../lib/mock-store";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<SearchParams> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { category } = await params;
  return { title: (await listCategories()).find(({ slug }) => slug === category)?.name ?? "Категория" };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ category }, search] = await Promise.all([params, searchParams]);
  return <Catalog categorySlug={category} search={search} />;
}
