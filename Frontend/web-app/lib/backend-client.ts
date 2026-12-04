import { catalogAssetOrigin } from "./assets";
import type { Category, Product, Style } from "./contract";

export type BackendProductDto = {
  id: string;
  name: string;
  price: number;
  category: string;
  inventory: number;
  createdAt?: string;
};

export type CreateBackendProductInput = {
  name: string;
  price: number;
  category: string;
  inventory: number;
};

const REQUEST_TIMEOUT_MS = 1500;

const categoryImageBySlug: Record<string, string> = {
  shoes: "nova",
  sneakers: "cobalt-sneakers",
  clothing: "hoodie",
  hoodies: "hoodie",
  shirts: "overshirt",
  jeans: "jeans",
  knitwear: "striped-knit",
  accessories: "crossbody",
  caps: "cobalt-cap",
  bags: "crossbody",
};

function backendBaseUrl() {
  const value = process.env.BACKEND_API_URL?.trim();
  return value ? value.replace(/\/+$/, "") : null;
}

/** Fetch all products from the .NET Backend API; returns null if unconfigured or unreachable. */
export async function fetchBackendProducts(): Promise<BackendProductDto[] | null> {
  const baseUrl = backendBaseUrl();
  if (!baseUrl) return null;

  try {
    const response = await fetch(`${baseUrl}/api/products`, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as unknown;
    return Array.isArray(data) ? (data as BackendProductDto[]) : null;
  } catch {
    return null;
  }
}

/** Create a product in the .NET Backend API; returns null if unconfigured or unreachable. */
export async function createBackendProduct(input: CreateBackendProductInput): Promise<BackendProductDto | null> {
  const baseUrl = backendBaseUrl();
  if (!baseUrl) return null;

  try {
    const response = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as BackendProductDto;
  } catch {
    return null;
  }
}

function resolveCategory(rawCategory: string, categories: Category[]): Category {
  const normalized = rawCategory.trim().toLocaleLowerCase("ru");
  return (
    categories.find(
      ({ slug, name }) => slug.toLowerCase() === normalized || name.toLocaleLowerCase("ru") === normalized,
    ) ??
    categories.find(({ slug }) => slug === "clothing") ??
    categories[0]
  );
}

/** Map a minimal Backend Product DTO into the rich Frontend Product shape using defaults for unmodeled fields. */
export function mapBackendProduct(
  item: BackendProductDto,
  categories: Category[],
  styles: Style[],
): Product {
  const category = resolveCategory(item.category, categories);
  const asset = categoryImageBySlug[category.slug] ?? "hoodie";
  const defaultStyle = styles.find(({ slug }) => slug === "casual") ?? styles[0];
  const price = Number(item.price) > 0 ? Number(item.price) : 1;
  const inventory = Math.max(0, Math.trunc(Number(item.inventory) || 0));

  return {
    id: item.id.toLowerCase(),
    name: item.name,
    shortDescription: `Категория: ${category.name} · В наличии: ${inventory} шт.`,
    description: `Товар синхронизирован с ASP.NET Core API (PostgreSQL). Категория в API: «${item.category}», остаток: ${inventory} шт.`,
    price,
    oldPrice: null,
    discountPercent: null,
    isNew: true,
    gender: "unisex",
    season: "demi",
    color: "базовый",
    category,
    styles: defaultStyle ? [defaultStyle] : [],
    images: [{ url: `${catalogAssetOrigin}/images/catalog/${asset}.webp`, sortOrder: 0 }],
    sizes: [{ size: "Единый", inventory }],
    characteristics: [
      { name: "Источник", value: "ASP.NET Core API (PostgreSQL)" },
      { name: "Категория API", value: item.category },
    ],
  };
}

/** Merge live Backend products (newest first) with local mock products, enriching matching IDs with mock details. */
export function mergeProductsWithBackend<T extends { styles: Style[]; categories: Category[]; products: Product[] }>(
  store: T,
  backendProducts: BackendProductDto[] | null,
): T {
  if (!backendProducts?.length) return store;

  const sortedBackend = [...backendProducts].sort((a, b) => {
    const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
    const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
    return timeB - timeA;
  });

  const existingById = new Map(store.products.map((product) => [product.id.toLowerCase(), product]));
  const backendIds = new Set<string>();
  const syncedFromBackend: Product[] = [];

  for (const raw of sortedBackend) {
    const id = raw.id.toLowerCase();
    backendIds.add(id);
    const local = existingById.get(id);
    if (local) {
      syncedFromBackend.push(local);
    } else {
      syncedFromBackend.push(mapBackendProduct(raw, store.categories, store.styles));
    }
  }

  const mockOnly = store.products.filter((product) => !backendIds.has(product.id.toLowerCase()));
  return {
    ...store,
    products: [...syncedFromBackend, ...mockOnly],
  };
}
