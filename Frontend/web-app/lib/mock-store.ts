import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { genderLabels, seasonLabels, sortLabels } from "./contract";
import type { Collection } from "./catalog-navigation";
import { facetLabel, optionFacets, type CatalogFacets, type OptionFacet } from "./catalog-facets";
import type {
  ApiError, CatalogFilters, Category, Characteristic, Gender, LoginResponse, Page,
  Product, ProductCard, ProductImage, ProductSize, Season, Style,
} from "./contract";
import { imageSource } from "./assets";
import { mapBackendProduct, createBackendCategory, createBackendStyle, fetchBackendCategories, fetchBackendProducts, fetchBackendStyles, mergeProductsWithBackend, upsertBackendProduct } from "./backend-client";
import { discountPercent, seedCategories, seedPopularity, seedProducts, seedStyles } from "./seed";

type Store = { styles: Style[]; categories: Category[]; products: Product[] };
type StoreSnapshot = {
  online: boolean;
  key: string;
  store: Store;
  lineageByCategoryId: Map<string, Category[]>;
  productsById: Map<string, Product>;
  searchTextByProductId: Map<string, string>;
  facetValuesByProductId: Map<string, Record<OptionFacet, string[]>>;
};

const runtime = globalThis as typeof globalThis & {
  clothingMock?: { writes: Promise<unknown>; signingKey: Buffer; snapshot?: StoreSnapshot };
};
const mockRuntime = runtime.clothingMock ??= { writes: Promise.resolve(), signingKey: randomBytes(32) };
const storePath = process.env.CLOTHING_MOCK_DB ?? path.join(process.cwd(), ".mock-data", "catalog.json");
const tokenLifetime = 3600;
const jwtHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
export const adminCookie = "clothingstore-mock-admin";

export class MockError extends Error {
  constructor(readonly status: number, readonly body: ApiError) {
    super(body.message);
  }
}

function fail(status: number, message: string, field?: string): never {
  throw new MockError(status, { message, ...(field && { errors: { [field]: [message] } }) });
}

function buildSnapshot(key: string, store: Store): Omit<StoreSnapshot, "online"> {
  const categoryById = new Map(store.categories.map((item) => [item.id, item]));
  const lineageByCategoryId = new Map<string, Category[]>();
  for (const category of store.categories) {
    const lineage = [category];
    let current = category;
    while (current.parentId) {
      const parent = categoryById.get(current.parentId);
      if (!parent || lineage.some(({ id }) => id === parent.id)) break;
      lineage.unshift(parent);
      current = parent;
    }
    lineageByCategoryId.set(category.id, lineage);
  }

  const productsById = new Map<string, Product>();
  const searchTextByProductId = new Map<string, string>();
  const facetValuesByProductId = new Map<string, Record<OptionFacet, string[]>>();

  for (const product of store.products) {
    productsById.set(product.id, product);
    const lineage = lineageByCategoryId.get(product.category.id) ?? categoryLineage(store, product.category);
    const categoryNames = lineage.map(({ name }) => name);
    const styleNames = product.styles.map(({ name }) => name);
    searchTextByProductId.set(
      product.id,
      searchText([product.name, product.shortDescription, product.color, ...categoryNames, ...styleNames].join(" ")),
    );
    facetValuesByProductId.set(product.id, {
      size: unique(product.sizes.filter(({ inventory }) => inventory > 0).map(({ size }) => size)),
      color: [product.color],
      style: unique(product.styles.map(({ slug }) => slug)),
      gender: [product.gender],
      season: [product.season],
    });
  }

  return { key, store, lineageByCategoryId, productsById, searchTextByProductId, facetValuesByProductId };
}

async function readStore(): Promise<Store> {
  try {
    return JSON.parse(await readFile(/* turbopackIgnore: true */ storePath, "utf8")) as Store;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { styles: [...seedStyles], categories: [...seedCategories], products: [...seedProducts] };
  }
}

async function loadSnapshot(): Promise<StoreSnapshot> {
  let fileKey = "ENOENT";
  let exists = false;
  try {
    const stats = await stat(/* turbopackIgnore: true */ storePath);
    fileKey = `${stats.mtimeMs}:${stats.size}`;
    exists = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  const backendConfigured = Boolean(process.env.BACKEND_API_URL?.trim());
  const [backendProducts, backendStyles, backendCategories] = await Promise.all([
    fetchBackendProducts(),
    backendConfigured ? fetchBackendStyles() : Promise.resolve(null),
    backendConfigured ? fetchBackendCategories() : Promise.resolve(null),
  ]);
  if (backendConfigured && (!backendProducts || !backendStyles || !backendCategories)) {
    fail(503, "Каталог временно недоступен. Повторите запрос.");
  }
  const backendKey = JSON.stringify({ backendProducts, backendStyles, backendCategories });
  const key = `${fileKey}::${backendKey}`;

  if (mockRuntime.snapshot?.key === key && mockRuntime.snapshot.online === (backendProducts !== null)) {
    return mockRuntime.snapshot;
  }

  const baseStore = exists
    ? JSON.parse(await readFile(/* turbopackIgnore: true */ storePath, "utf8")) as Store
    : { styles: [...seedStyles], categories: [...seedCategories], products: [...seedProducts] };
  const taxonomyStore = backendStyles && backendCategories
    ? { ...baseStore, styles: backendStyles, categories: backendCategories }
    : baseStore;
  const store = mergeProductsWithBackend(taxonomyStore, backendProducts);
  const snapshot = { ...buildSnapshot(key, store), online: backendProducts !== null };
  mockRuntime.snapshot = snapshot;
  return snapshot;
}

const getSnapshot = cache(loadSnapshot);

function changeStore<T>(change: (store: Store) => T): Promise<T> {
  const pending = mockRuntime.writes.then(async () => {
    const store = await readStore();
    const result = change(store);
    const temporaryPath = `${storePath}.${process.pid}.tmp`;
    await mkdir(path.dirname(storePath), { recursive: true });
    await writeFile(temporaryPath, JSON.stringify(store, null, 2), "utf8");
    await rename(temporaryPath, storePath);
    mockRuntime.snapshot = undefined;
    return result;
  });
  mockRuntime.writes = pending.catch(() => undefined);
  return pending;
}

const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const unique = <T>(items: T[]) => [...new Set(items)];

function object(value: unknown, field?: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(400, "Ожидается объект.", field);
  }
  return value as Record<string, unknown>;
}

function label(value: unknown, field: string) {
  if (typeof value !== "string" || !value.trim()) fail(400, "Заполните поле.", field);
  return value.trim();
}

function uuid(value: unknown, field: string) {
  if (typeof value !== "string" || !uuidPattern.test(value)) fail(400, "Ожидается UUID.", field);
  return value;
}

function number(value: unknown, field: string, min: number, integer = false) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
    fail(400, "Укажите допустимое число.", field);
  }
  return value;
}

function list(value: unknown, field: string, min = 1): unknown[] {
  if (!Array.isArray(value) || value.length < min) fail(400, "Заполните список.", field);
  return value;
}

function fieldChoice<T extends string>(value: unknown, choices: Record<T, string>, field: string): T {
  if (typeof value !== "string" || !Object.hasOwn(choices, value)) fail(400, "Недопустимое значение.", field);
  return value as T;
}

function integerParam(query: URLSearchParams, field: string, defaultValue: number, max = Number.MAX_SAFE_INTEGER) {
  const value = query.get(field);
  if (value === null) return defaultValue;
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || parsed < 1 || parsed > max) fail(400, `Допустимое значение: от 1 до ${max}.`, field);
  return parsed;
}

function priceParam(query: URLSearchParams, field: string) {
  const value = query.get(field);
  return value === null ? null : number(value.trim() ? Number(value) : NaN, field, 0);
}

function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const offset = (page - 1) * pageSize;
  return { items: items.slice(offset, offset + pageSize), page, pageSize, total: items.length };
}

export function listImages(images: ProductImage[]) {
  return [...images].sort((first, second) => first.sortOrder - second.sortOrder);
}

function imageForOrigin(url: string, origin?: string) {
  return origin && imageSource(url).startsWith("/") ? new URL(imageSource(url), origin).href : url;
}

function withImageOrigin(product: Product, origin?: string): Product {
  if (!origin) return product;
  return { ...product, images: product.images.map((image) => ({ ...image, url: imageForOrigin(image.url, origin) })) };
}

function card(product: Product, origin?: string): ProductCard {
  const { id, name, shortDescription, price, oldPrice, discountPercent, isNew } = product;
  return { id, name, shortDescription, price, oldPrice, discountPercent, isNew, imageUrl: imageForOrigin(listImages(product.images)[0].url, origin) };
}

function categoryLineage(store: Store, category: Category) {
  const lineage = [category];
  let current = category;
  while (current.parentId) {
    const parent = store.categories.find(({ id }) => id === current.parentId);
    if (!parent || lineage.some(({ id }) => id === parent.id)) break;
    lineage.unshift(parent);
    current = parent;
  }
  return lineage;
}

function selectProducts(snapshot: StoreSnapshot, { style, category }: { style?: string | null; category?: string | null }) {
  const { store, lineageByCategoryId } = snapshot;
  return store.products.filter((product) => (
    (!style || product.styles.some(({ slug }) => slug === style)) &&
    (!category || (lineageByCategoryId.get(product.category.id) ?? categoryLineage(store, product.category)).some(({ slug }) => slug === category))
  ));
}

function collectionProducts(products: Product[], kind?: Collection | null) {
  if (kind === "new") return products.filter(({ isNew }) => isNew);
  if (kind === "popular") {
    const rank = (id: string) => seedPopularity.get(id) ?? 0;
    return products.filter(({ id }) => rank(id) > 0).sort((first, second) => rank(second.id) - rank(first.id));
  }
  return products;
}

type CatalogSelection = { collection?: Collection | null; search?: string };

function searchText(text: string) {
  return text.normalize("NFKC").toLocaleLowerCase("ru").replaceAll("ё", "е");
}

function catalogProducts(snapshot: StoreSnapshot, scope: Parameters<typeof selectProducts>[1], selection?: CatalogSelection) {
  const products = collectionProducts(selectProducts(snapshot, scope), selection?.collection);
  if (!selection?.search) return products;
  const words = searchText(selection.search).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return [];
  return products.filter((product) => {
    const text = snapshot.searchTextByProductId.get(product.id) ?? "";
    return words.every((word) => text.includes(word));
  });
}

export async function listStyles() {
  return (await getSnapshot()).store.styles;
}

export async function listCategories(style?: string | null) {
  const snapshot = await getSnapshot();
  const { store, lineageByCategoryId } = snapshot;
  if (!style) return store.categories;
  const included = new Set(
    selectProducts(snapshot, { style })
      .flatMap(({ category }) => lineageByCategoryId.get(category.id) ?? categoryLineage(store, category))
      .map(({ id }) => id),
  );
  return store.categories.filter(({ id }) => included.has(id));
}

function productPredicates(query: URLSearchParams) {
  const genders = query.getAll("gender").map((value) => fieldChoice(value, genderLabels, "gender"));
  const seasons = query.getAll("season").map((value) => fieldChoice(value, seasonLabels, "season"));
  const sizes = query.getAll("size");
  const colors = query.getAll("color");
  const priceMin = priceParam(query, "priceMin");
  const priceMax = priceParam(query, "priceMax");
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    fail(400, "Цена «от» должна быть меньше или равна цене «до».", "priceMin");
  }
  const style = query.get("style");
  return {
    gender: (product: Product) => !genders.length || genders.includes(product.gender),
    season: (product: Product) => !seasons.length || seasons.includes(product.season),
    color: (product: Product) => !colors.length || colors.includes(product.color),
    size: (product: Product) => !sizes.length || product.sizes.some(({ size, inventory }) => sizes.includes(size) && inventory > 0),
    style: (product: Product) => !style || product.styles.some(({ slug }) => slug === style),
    price: (product: Product) => (priceMin === null || product.price >= priceMin) && (priceMax === null || product.price <= priceMax),
  };
}

export const CATALOG_PAGE_SIZE = 24;
export const MAX_CARD_PREVIEW_IMAGES = 5;

function productPage(products: Product[], query: URLSearchParams) {
  const sort = query.has("sort") ? fieldChoice(query.get("sort"), sortLabels, "sort") : null;
  const page = integerParam(query, "page", 1);
  const pageSize = integerParam(query, "pageSize", CATALOG_PAGE_SIZE, 100);
  const ordered = sort ? [...products].sort((first, second) => sort === "price_asc" ? first.price - second.price : second.price - first.price) : products;
  return paginate(ordered, page, pageSize);
}

export async function listProducts(query: URLSearchParams, origin?: string, selection?: CatalogSelection) {
  const predicates = Object.values(productPredicates(query));
  const products = catalogProducts(await getSnapshot(), { category: query.get("category") }, selection);
  const slice = productPage(products.filter((product) => predicates.every((matches) => matches(product))), query);
  return { ...slice, items: slice.items.map((product) => card(product, origin)) };
}

export type CatalogCard = ProductCard & { previewImages: string[] };

function catalogCard(product: Product, origin?: string): CatalogCard {
  const primary = card(product, origin);
  const previewImages: string[] = [];
  for (const { url } of listImages(product.images)) {
    const resolved = imageForOrigin(url, origin);
    if (!previewImages.includes(resolved)) previewImages.push(resolved);
    if (previewImages.length >= MAX_CARD_PREVIEW_IMAGES) break;
  }
  if (!previewImages.length) previewImages.push(primary.imageUrl);
  return { ...primary, previewImages };
}

export async function getCatalogView(query: URLSearchParams, category?: string, selection?: CatalogSelection) {
  const snapshot = await getSnapshot();
  const { store, facetValuesByProductId } = snapshot;
  const products = catalogProducts(snapshot, { category }, selection);
  const styles = new Map(store.styles.map(({ slug, name }) => [slug, name]));
  const counts = {
    size: new Map<string, number>(), color: new Map<string, number>(), style: new Map<string, number>(),
    gender: new Map<string, number>(), season: new Map<string, number>(),
  };
  for (const slug of styles.keys()) counts.style.set(slug, 0);

  let predicates;
  let error: string | undefined;
  try {
    predicates = productPredicates(query);
  } catch (issue) {
    if (!(issue instanceof MockError)) throw issue;
    error = issue.message;
  }

  let priceMin = Infinity;
  let priceMax = -Infinity;
  const matching: Product[] = [];
  for (const product of products) {
    let missCount = 0;
    let firstMiss: OptionFacet | null = null;
    if (predicates) {
      for (const name of optionFacets) {
        if (!predicates[name](product)) {
          missCount++;
          if (missCount === 1) firstMiss = name;
          else break;
        }
      }
    }
    const priceMatches = predicates?.price(product) ?? true;
    if (missCount === 0 && priceMatches) matching.push(product);
    priceMin = Math.min(priceMin, product.price);
    priceMax = Math.max(priceMax, product.price);

    const productFacets = facetValuesByProductId.get(product.id)!;
    for (const facet of optionFacets) {
      const contributes = priceMatches && (missCount === 0 || (missCount === 1 && firstMiss === facet));
      const increment = contributes ? 1 : 0;
      for (const value of productFacets[facet]) {
        counts[facet].set(value, (counts[facet].get(value) ?? 0) + increment);
      }
    }
  }

  const options = {} as CatalogFacets["options"];
  for (const facet of optionFacets) {
    const values = unique([...counts[facet].keys(), ...query.getAll(facet)]);
    options[facet] = values.map((value) => ({ value, label: facetLabel(facet, value, styles.get(value)), count: counts[facet].get(value) ?? 0 }));
    if (facet === "color") options.color.sort((a, b) => a.label.localeCompare(b.label, "ru"));
  }
  const facets: CatalogFacets = { options, priceMin: products.length ? priceMin : null, priceMax: products.length ? priceMax : null };
  let page: Page<CatalogCard> | undefined;
  if (!error) {
    try {
      const slice = productPage(matching, query);
      page = { ...slice, items: slice.items.map((product) => catalogCard(product)) };
    } catch (issue) {
      if (!(issue instanceof MockError)) throw issue;
      error = issue.message;
    }
  }
  return { facets, page, error };
}

export async function outfitProducts() {
  return (await getSnapshot()).store.products.filter(product =>
    product.sizes.some(size => size.inventory > 0)
  ).map(product => ({ ...catalogCard(product), category: product.category.slug,
    gender: product.gender, styles: product.styles.map(style => style.id) }));
}

export async function canOrderProducts() {
  return (await getSnapshot()).online;
}

export async function getProduct(id: string, origin?: string) {
  const product = (await getSnapshot()).productsById.get(id.toLowerCase());
  if (!product) fail(404, "Товар не найден.");
  return withImageOrigin(product, origin);
}

export async function getCatalogFilters(style?: string | null, category?: string | null, selection?: CatalogSelection): Promise<CatalogFilters> {
  const products = catalogProducts(await getSnapshot(), { style, category }, selection);
  const prices = products.map(({ price }) => price);
  return {
    genders: unique(products.map(({ gender }) => gender)),
    seasons: unique(products.map(({ season }) => season)),
    sizes: unique(products.flatMap(({ sizes }) => sizes.filter(({ inventory }) => inventory > 0).map(({ size }) => size)))
      .sort((first, second) => first.localeCompare(second, "ru", { numeric: true })),
    colors: unique(products.map(({ color }) => color)).sort((first, second) => first.localeCompare(second, "ru")),
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
  };
}

export async function listCollection(kind: Collection, query: URLSearchParams, origin?: string) {
  const limit = integerParam(query, "limit", 8, 24);
  const { products } = (await getSnapshot()).store;
  return collectionProducts(products, kind).slice(0, limit).map((product) => card(product, origin));
}

function sign(payload: string) {
  return createHmac("sha256", mockRuntime.signingKey).update(payload).digest("base64url");
}

export function login(payload: unknown): LoginResponse {
  const credentials = typeof payload === "object" && payload !== null ? payload as Record<string, unknown> : {};
  if (credentials.email !== "admin@store.local" || credentials.password !== "secret") {
    fail(401, "Проверьте электронную почту и пароль.");
  }
  const claims = Buffer.from(JSON.stringify({
    exp: Math.floor(Date.now() / 1000) + tokenLifetime,
    sub: "admin@store.local",
    jti: randomUUID(),
  })).toString("base64url");
  const signingInput = `${jwtHeader}.${claims}`;
  return { accessToken: `${signingInput}.${sign(signingInput)}`, tokenType: "Bearer", expiresIn: tokenLifetime };
}

export function authenticated(token?: string | null) {
  if (!token) return false;
  const [header, payload, signature, extra] = token.split(".");
  if (extra !== undefined || header !== jwtHeader || !payload || !signature) return false;
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const provided = Buffer.from(signature);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return false;
  const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp: number };
  return exp > Date.now() / 1000;
}

export async function requireAdmin(token?: string | null) {
  if (process.env.BACKEND_API_URL?.trim()) {
    const { backendAdminProfile } = await import("./backend-client");
    const profile = token ? await backendAdminProfile(token) : null;
    if (profile?.role !== "admin") fail(401, "Войдите в панель администратора.");
    return;
  }
  if (!authenticated(token)) fail(401, "Войдите в панель администратора.");
}

function readTaxonomy(value: unknown) {
  const body = object(value);
  const name = label(body.name, "name");
  const slug = label(body.slug, "slug");
  if (!slugPattern.test(slug)) fail(400, "Используйте строчные латинские буквы, цифры и дефис.", "slug");
  return { name, slug };
}

export async function createStyle(token: string | undefined, value: unknown) {
  await requireAdmin(token);
  const input = readTaxonomy(value);
  if ((await getSnapshot()).store.styles.some(({ slug }) => slug === input.slug)) {
    fail(409, "Стиль с таким адресом уже существует.", "slug");
  }
  const remote = await createBackendStyle(input, token);
  if (remote.status === "offline" && process.env.BACKEND_API_URL?.trim()) fail(503, "Сервер недоступен. Стиль не сохранён.");
  if (remote.status === "rejected") fail(409, remote.message, "slug");
  return changeStore((store) => {
    if (store.styles.some(({ slug }) => slug === input.slug)) fail(409, "Стиль с таким адресом уже существует.", "slug");
    const style = { id: remote.status === "ok" ? remote.body.id : randomUUID(), ...input };
    store.styles.push(style);
    return style;
  });
}

export async function createCategory(token: string | undefined, value: unknown) {
  await requireAdmin(token);
  const input = readTaxonomy(value);
  const body = object(value);
  const parentId = body.parentId == null ? null : uuid(body.parentId, "parentId");
  const snapshot = await getSnapshot();
  if (parentId && !snapshot.store.categories.some(({ id }) => id === parentId)) fail(404, "Родительская категория не найдена.", "parentId");
  if (snapshot.store.categories.some(({ slug }) => slug === input.slug)) fail(409, "Категория с таким адресом уже существует.", "slug");
  const remote = await createBackendCategory({ ...input, parentId }, token);
  if (remote.status === "offline" && process.env.BACKEND_API_URL?.trim()) fail(503, "Сервер недоступен. Категория не сохранена.");
  if (remote.status === "rejected") fail(remote.message.includes("уже существует") ? 409 : 400, remote.message, "slug");
  return changeStore((store) => {
    if (parentId && !store.categories.some(({ id }) => id === parentId)) fail(404, "Родительская категория не найдена.", "parentId");
    if (store.categories.some(({ slug }) => slug === input.slug)) fail(409, "Категория с таким адресом уже существует.", "slug");
    const category = { id: remote.status === "ok" ? remote.body.id : randomUUID(), ...input, parentId };
    store.categories.push(category);
    return category;
  });
}

export async function listAdminProducts(token: string | undefined, query: URLSearchParams, origin?: string) {
  await requireAdmin(token);
  const search = query.get("name")?.trim().toLowerCase();
  const products = (await getSnapshot()).store.products.filter(product =>
    (!search || product.name.toLowerCase().includes(search)) &&
    (query.get("stock") !== "empty" || product.sizes.every(size => !size.inventory))
  );
  const page = paginate(products, integerParam(query, "page", 1), integerParam(query, "pageSize", 24, 100));
  return { ...page, items: page.items.map((product) => withImageOrigin(product, origin)) };
}

function productImage(value: unknown): ProductImage {
  const image = object(value, "images");
  const url = label(image.url, "images");
  if (!URL.canParse(url) || !["http:", "https:"].includes(new URL(url).protocol)) {
    fail(400, "Укажите полный URL фотографии (http или https).", "images");
  }
  return { url, sortOrder: number(image.sortOrder, "images", 0, true) };
}

function productSize(value: unknown): ProductSize {
  const row = object(value, "sizes");
  return { size: label(row.size, "sizes"), inventory: number(row.inventory, "sizes", 0, true) };
}

function characteristic(value: unknown): Characteristic {
  const row = object(value, "characteristics");
  return { name: label(row.name, "characteristics"), value: label(row.value, "characteristics") };
}

export async function saveProduct(token: string | undefined, value: unknown, id?: string, origin?: string) {
  await requireAdmin(token);
  const body = object(value);
  const name = label(body.name, "name");
  const shortDescription = label(body.shortDescription, "shortDescription");
  const description = label(body.description, "description");
  const color = label(body.color, "color");
  const price = number(body.price, "price", 0);
  if (price === 0) fail(400, "Цена должна быть больше нуля.", "price");
  const oldPrice = body.oldPrice == null ? null : number(body.oldPrice, "oldPrice", 0);
  if (oldPrice !== null && oldPrice <= price) fail(400, "Старая цена должна быть выше текущей.", "oldPrice");
  const discount = discountPercent(price, oldPrice);
  if (discount !== null && (discount < 1 || discount > 99)) fail(400, "Округлённая скидка должна быть от 1 до 99%.", "oldPrice");
  const { isNew } = body;
  if (typeof isNew !== "boolean") fail(400, "Укажите, является ли товар новинкой.", "isNew");
  const gender: Gender = fieldChoice(body.gender, genderLabels, "gender");
  const season: Season = fieldChoice(body.season, seasonLabels, "season");
  const categoryId = uuid(body.categoryId, "categoryId");
  const styleIds = unique(list(body.styleIds, "styleIds").map((styleId) => uuid(styleId, "styleIds")));
  const images = listImages(list(body.images, "images").map(productImage));
  const sizes = list(body.sizes, "sizes").map(productSize);
  const characteristics = body.characteristics === undefined ? [] : list(body.characteristics, "characteristics", 0).map(characteristic);

  const currentSnapshot = await getSnapshot();
  const initialCategory = currentSnapshot.store.categories.find((item) => item.id === categoryId);
  if (!initialCategory) fail(404, "Категория не найдена.", "categoryId");
  for (const styleId of styleIds) {
    if (!currentSnapshot.store.styles.some((item) => item.id === styleId)) fail(404, "Один из стилей не найден.", "styleIds");
  }
  const normalizedId = id?.toLowerCase();
  if (normalizedId !== undefined && !currentSnapshot.productsById.has(normalizedId)) fail(404, "Товар не найден.");

  const remote = await upsertBackendProduct({
    name, shortDescription, description, price, oldPrice, isNew, gender, season, color, categoryId, styleIds, images, sizes, characteristics,
  }, normalizedId, token);
  if (remote.status === "rejected") fail(400, remote.message);
  if (remote.status === "ok") {
    return withImageOrigin(mapBackendProduct(remote.body, currentSnapshot.store.categories, currentSnapshot.store.styles), origin);
  }
  if (process.env.BACKEND_API_URL?.trim()) fail(503, "Сервер недоступен. Изменения не сохранены.");

  return changeStore((store) => {
    const index = normalizedId === undefined ? -1 : store.products.findIndex((product) => product.id.toLowerCase() === normalizedId);
    const category = store.categories.find((item) => item.id === categoryId);
    if (!category) fail(404, "Категория не найдена.", "categoryId");
    const styles = styleIds.map((styleId) => {
      const style = store.styles.find((item) => item.id === styleId);
      if (!style) fail(404, "Один из стилей не найден.", "styleIds");
      return style;
    });
    const product: Product = {
      id: normalizedId ?? randomUUID(),
      name, shortDescription, description, price, oldPrice, discountPercent: discount,
      isNew, gender, season, color, category, styles, images, sizes, characteristics,
    };
    if (index < 0) store.products.unshift(product);
    else store.products[index] = product;
    return withImageOrigin(product, origin);
  });
}
