import { NextResponse } from "next/server";
import { CATALOG_PAGE_SIZE, getCatalogView } from "../../../lib/mock-store";

export const dynamic = "force-dynamic";

/** Serve paginated storefront cards with a fixed batch size for infinite scrolling. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = new URLSearchParams(searchParams);
  const category = query.get("category") || undefined;
  const collectionParam = query.get("collection");
  const collection = collectionParam === "new" || collectionParam === "popular" ? collectionParam : null;
  const search = query.get("q")?.trim() ?? "";

  query.delete("category");
  query.delete("collection");
  query.delete("q");
  for (const [key, value] of [...query.entries()]) {
    if (value === "") query.delete(key);
  }
  query.set("pageSize", String(CATALOG_PAGE_SIZE));

  const { page, error } = await getCatalogView(query, category, { collection, search });
  if (error || !page) {
    return NextResponse.json({ message: error ?? "Invalid catalog query" }, { status: 400 });
  }

  return NextResponse.json(page, { headers: { "Cache-Control": "private, no-cache, must-revalidate" } });
}
