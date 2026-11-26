import { notFound } from "next/navigation";
import { Catalog } from "../../../../components/catalog";
import type { SearchParams } from "../../../../lib/catalog-navigation";
import { listCategories, listStyles } from "../../../../lib/mock-store";

type Props = { params: Promise<{ style: string; category?: string[] }>; searchParams: Promise<SearchParams> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { style, category } = await params;
  const items = category?.length ? await listCategories() : await listStyles();
  return { title: items.find(({ slug }) => slug === (category?.[0] ?? style))?.name ?? "Каталог" };
}

export default async function StylePage({ params, searchParams }: Props) {
  const [{ style, category }, search] = await Promise.all([params, searchParams]);
  if (category && category.length > 1) notFound();
  return <Catalog styleSlug={style} categorySlug={category?.[0]} search={search} />;
}
