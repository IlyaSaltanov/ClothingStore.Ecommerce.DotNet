import { Catalog } from "../components/catalog";
import type { SearchParams } from "../lib/catalog-navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Каталог" };

export default async function Home({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <Catalog search={await searchParams} />;
}
