import { catalogAssetOrigin } from "./assets";
import { sortProductSizes } from "./catalog-sizes";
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

const REQUEST_TIMEOUT_MS = 5000;
const WRITE_TIMEOUT_MS = 8000;

export function backendBaseUrl() {
  return process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") || "http://localhost:5216";
}

async function readMessage(response: Response) {
  const payload = await response.json().catch(() => null) as { message?: string } | null;
  return payload?.message ?? "Сервер отклонил запрос.";
}

async function send<T>(path: string, method: string, body?: unknown, token?: string): Promise<BackendWrite<T>> {
  const baseUrl = backendBaseUrl();
  const headers = new Headers();
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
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

export async function fetchBackendStyles(): Promise<Style[] | null> {
  const result = await send<unknown>("/api/styles", "GET");
  if (result.status !== "ok" || !Array.isArray(result.body)) return null;
  return result.body as Style[];
}

export async function fetchBackendCategories(): Promise<Category[] | null> {
  const result = await send<unknown>("/api/categories", "GET");
  if (result.status !== "ok" || !Array.isArray(result.body)) return null;
  return result.body as Category[];
}

export function createBackendStyle(input: { name: string; slug: string }, token?: string) {
  return send<Style>("/api/styles", "POST", input, token);
}

export function createBackendCategory(input: { name: string; slug: string; parentId: string | null }, token?: string) {
  return send<{ id: string; name: string; slug: string; parentId: string | null }>("/api/categories", "POST", input, token);
}

export async function upsertBackendProduct(input: UpsertBackendProduct, id?: string, token?: string): Promise<BackendWrite<BackendProductDto>> {
  if (!id) return send<BackendProductDto>("/api/products", "POST", input, token);

  return send<BackendProductDto>(`/api/products/${id}`, "PUT", input, token);
}

export async function loginBackendAdmin(email: string, password: string, origin: string) {
  const baseUrl = backendBaseUrl();
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });
  if (!login.ok) {
    const payload = await login.json().catch(() => null) as { message?: string } | null;
    throw new Error(payload?.message ?? "Проверьте электронную почту и пароль.");
  }
  const session = await login.json() as { accessToken: string; expiresIn: number };
  const me = await fetch(`${baseUrl}/api/users/me`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!me.ok) throw new Error("Не удалось получить профиль администратора.");
  const profile = await me.json() as { role?: string };
  if (profile.role !== "admin") throw new Error("Этот аккаунт не может войти в панель администратора.");
  return session;
}

export async function backendAdminProfile(token: string) {
  const baseUrl = backendBaseUrl();
  try {
    const me = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!me.ok) return null;
    return await me.json() as { id: string; email: string; name: string | null; role: string };
  } catch {
    return null;
  }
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
    sizes: sortProductSizes(item.sizes?.length ? item.sizes : [{ size: "Единый", inventory: 0 }]),
    characteristics: item.characteristics ?? [],
  };
}

export function mergeProductsWithBackend<T extends { styles: Style[]; categories: Category[]; products: Product[] }>(
  store: T,
  backendProducts: BackendProductDto[] | null,
): T {
  if (!backendProducts) return store;

  const sortedBackend = [...backendProducts].sort((first, second) => {
    const timeA = first.createdAt ? Date.parse(first.createdAt) : 0;
    const timeB = second.createdAt ? Date.parse(second.createdAt) : 0;
    return timeB - timeA;
  });

  const products = sortedBackend.map(item => mapBackendProduct(item, store.categories, store.styles));
  return { ...store, products };
}
