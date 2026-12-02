export const genderLabels = { male: "Мужской", female: "Женский", unisex: "Унисекс" } as const;
export const seasonLabels = { winter: "Зима", demi: "Демисезон", summer: "Лето" } as const;
export const sortLabels = { price_asc: "Сначала дешевле", price_desc: "Сначала дороже" } as const;

export type Gender = keyof typeof genderLabels;
export type Season = keyof typeof seasonLabels;
export type ProductSort = keyof typeof sortLabels;

export type Style = { id: string; name: string; slug: string };
export type Category = Style & { parentId?: string | null };
export type ProductImage = { url: string; sortOrder: number };
export type ProductSize = { size: string; inventory: number };
export type Characteristic = { name: string; value: string };

type ProductSummary = {
  id: string;
  name: string;
  shortDescription: string;
  price: number;
  oldPrice?: number | null;
  discountPercent?: number | null;
  isNew: boolean;
};

export type ProductCard = ProductSummary & { imageUrl: string };
export type Product = ProductSummary & {
  description: string;
  gender: Gender;
  season: Season;
  color: string;
  category: Category;
  styles: Style[];
  images: ProductImage[];
  sizes: ProductSize[];
  characteristics: Characteristic[];
};

export type Page<T> = { items: T[]; page: number; pageSize: number; total: number };
export type ProductCardPage = Page<ProductCard>;
export type ProductPage = Page<Product>;
export type CatalogFilters = {
  genders: Gender[];
  seasons: Season[];
  sizes: string[];
  colors: string[];
  priceMin: number | null;
  priceMax: number | null;
};

export type LoginRequest = { email: string; password: string };
export type LoginResponse = { accessToken: string; tokenType: string; expiresIn: number };
export type CreateStyleRequest = Omit<Style, "id">;
export type CreateCategoryRequest = Omit<Category, "id">;
export type UpsertProductRequest = Omit<Product, "id" | "discountPercent" | "category" | "styles" | "characteristics"> & {
  categoryId: string;
  styleIds: string[];
  characteristics?: Characteristic[];
};

export type ApiError = { message: string; errors?: Record<string, string[]> };
