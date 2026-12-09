import { catalogAssetOrigin } from "./assets";
import type { Category, Characteristic, Gender, Product, ProductImage, ProductSize, Season, Style } from "./contract";

export type BackendProductDto = {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  price: number;
  oldPrice?: number | null;
  discountPercent?: number | null;
  isNew: boolean;
  gender: Gender;
  season: Season;
  color: string;
  categoryId: string;
  styleIds: string[];
  images: ProductImage[];
  sizes: ProductSize[];
  characteristics: Characteristic[];
  createdAt?: string;
};

export type UpsertBackendProduct = Omit<BackendProductDto, "id" | "discountPercent" | "createdAt">;

type BackendWrite<T> =
  | { status: "ok"; body: T }
  | { status: "offline" }
  | { status: "rejected"; message: string };

const REQUEST_TIMEOUT_MS = 1500;
const WRITE_TIMEOUT_MS = 5000;

function backendBaseUrl() {
  const value = process.env.BACKEND_API_URL?.trim();
  return value ? value.replace(/\/+$/, "") : null;
}

async function readMessage(response: Response) {
  const payload = await response.json().catch(() => null) as { message?: string } | null;
  return payload?.message ?? "Сервер отклонил запрос.";
}

async function send<T>(path: string, method: string, body?: unknown): Promise<BackendWrite<T>> {
  const baseUrl = backendBaseUrl();
  if (!baseUrl) return { status: "offline" };

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(method === "GET" ? REQUEST_TIMEOUT_MS : WRITE_TIMEOUT_MS),
    });
    if (!response.ok) return { status: "rejected", message: await readMessage(response) };
    return { status: "ok", body: await response.json() as T };
  } catch {
    return { status: "offline" };
  }
}

export async function fetchBackendProducts(): Promise<BackendProductDto[] | null> {
  const result = await send<unknown>("/api/products", "GET");
  if (result.status !== "ok" || !Array.isArray(result.body)) return null;
  return result.body as BackendProductDto[];
}

export function createBackendStyle(input: { name: string; slug: string }) {
  return send<Style>("/api/styles", "POST", input);
}

export function createBackendCategory(input: { name: string; slug: string; parentId: string | null }) {
  return send<{ id: string; name: string; slug: string; parentId: string | null }>("/api/categories", "POST", input);
}

export async function upsertBackendProduct(input: UpsertBackendProduct, id?: string): Promise<BackendWrite<BackendProductDto>> {
  if (!id) return send<BackendProductDto>("/api/products", "POST", input);

  const updated = await send<BackendProductDto>(`/api/products/${id}`, "PUT", input);
  if (updated.status === "rejected" && updated.message === "Товар не найден.") {
    return send<BackendProductDto>("/api/products", "POST", input);
  }
  return updated;
}

function resolveCategory(categoryId: string, categories: Category[]): Category {
  return (
    categories.find(({ id }) => id === categoryId) ??
    categories.find(({ slug }) => slug === "clothing") ??
    categories[0]
  );
}

export function mapBackendProduct(item: BackendProductDto, categories: Category[], styles: Style[]): Product {
  const category = resolveCategory(item.categoryId, categories);
  const linked = item.styleIds
    .map((id) => styles.find((style) => style.id === id))
    .filter((style): style is Style => style !== undefined);
  const fallbackStyle = styles.find(({ slug }) => slug === "casual") ?? styles[0];
  const price = Number(item.price) > 0 ? Number(item.price) : 1;

  return {
    id: item.id.toLowerCase(),
    name: item.name,
    shortDescription: item.shortDescription,
    description: item.description,
    price,
    oldPrice: item.oldPrice ?? null,
    discountPercent: item.discountPercent ?? null,
    isNew: Boolean(item.isNew),
    gender: item.gender,
    season: item.season,
    color: item.color,
    category,
    styles: linked.length ? linked : fallbackStyle ? [fallbackStyle] : [],
    images: item.images?.length
      ? [...item.images].sort((first, second) => first.sortOrder - second.sortOrder)
      : [{ url: `${catalogAssetOrigin}/images/catalog/hoodie.webp`, sortOrder: 0 }],
    sizes: item.sizes?.length ? item.sizes : [{ size: "Единый", inventory: 0 }],
    characteristics: item.characteristics ?? [],
  };
}

export function mergeProductsWithBackend<T extends { styles: Style[]; categories: Category[]; products: Product[] }>(
  store: T,
  backendProducts: BackendProductDto[] | null,
): T {
  if (!backendProducts?.length) return store;

  const sortedBackend = [...backendProducts].sort((first, second) => {
    const timeA = first.createdAt ? Date.parse(first.createdAt) : 0;
    const timeB = second.createdAt ? Date.parse(second.createdAt) : 0;
    return timeB - timeA;
  });

  const backendIds = new Set<string>();
  const syncedFromBackend = sortedBackend.map((item) => {
    const id = item.id.toLowerCase();
    backendIds.add(id);
    return mapBackendProduct(item, store.categories, store.styles);
  });
  const mockOnly = store.products.filter((product) => !backendIds.has(product.id.toLowerCase()));
  return { ...store, products: [...syncedFromBackend, ...mockOnly] };
}
