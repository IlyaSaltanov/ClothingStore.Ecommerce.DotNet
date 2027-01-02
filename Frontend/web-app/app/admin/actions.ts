"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdminSession } from "../../lib/admin-session";
import { loginBackendAdmin } from "../../lib/backend-client";
import type { ApiError, CreateCategoryRequest, CreateStyleRequest, LoginRequest, UpsertProductRequest } from "../../lib/contract";
import { adminCookie, createCategory, createStyle, login, MockError, saveProduct } from "../../lib/mock-store";

const field = (form: FormData, key: string) => String(form.get(key) ?? "");

async function requestOrigin() {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host")?.split(",")[0].trim() || headerStore.get("host")?.trim();
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0].trim() || "http";
  return host ? `${proto}://${host}` : "http://localhost";
}
const numeric = (value: string) => value.trim() ? Number(value) : NaN;

function actionError(error: unknown): ApiError {
  if (!(error instanceof MockError)) throw error;
  return error.body;
}

export async function signIn(_: ApiError | null, form: FormData): Promise<ApiError> {
  const credentials: LoginRequest = { email: field(form, "email").trim(), password: field(form, "password") };
  try {
    const session = process.env.BACKEND_API_URL?.trim()
      ? await loginBackendAdmin(credentials.email, credentials.password, await requestOrigin())
      : login(credentials);
    const headerStore = await headers();
    const secure = headerStore.get("x-forwarded-proto")?.split(",")[0].trim() === "https";
    (await cookies()).set(adminCookie, session.accessToken, {
      httpOnly: true, sameSite: "lax", path: "/", maxAge: session.expiresIn, secure,
    });
  } catch (error) {
    if (error instanceof MockError) return actionError(error);
    return { message: error instanceof Error ? error.message : "Проверьте электронную почту и пароль." };
  }
  redirect("/admin");
}

export async function signOut() {
  (await cookies()).delete(adminCookie);
  redirect("/admin/login");
}

export async function submitTaxonomy(kind: "styles" | "categories", _: ApiError | null, form: FormData): Promise<ApiError> {
  const token = await requireAdminSession();
  try {
    const entry: CreateStyleRequest = { name: field(form, "name"), slug: field(form, "slug") };
    if (kind === "styles") await createStyle(token, entry);
    else {
      const category: CreateCategoryRequest = { ...entry, parentId: field(form, "parentId") || null };
      await createCategory(token, category);
    }
  } catch (error) {
    return actionError(error);
  }
  revalidatePath("/", "layout");
  redirect(`/admin/${kind}?created=1`);
}

export async function submitProduct(id: string | undefined, _: ApiError | null, form: FormData): Promise<ApiError> {
  const token = await requireAdminSession();
  const payload: UpsertProductRequest = {
    name: field(form, "name"),
    shortDescription: field(form, "shortDescription"),
    description: field(form, "description"),
    price: numeric(field(form, "price")),
    oldPrice: field(form, "oldPrice") ? numeric(field(form, "oldPrice")) : null,
    categoryId: field(form, "categoryId"),
    styleIds: form.getAll("styleIds").map(String),
    gender: field(form, "gender") as UpsertProductRequest["gender"],
    season: field(form, "season") as UpsertProductRequest["season"],
    color: field(form, "color"),
    isNew: form.has("isNew"),
    images: form.getAll("imageUrl").map((url, index) => ({ url: String(url), sortOrder: numeric(String(form.getAll("sortOrder")[index] ?? "")) })),
    sizes: form.getAll("size").map((size, index) => ({ size: String(size), inventory: numeric(String(form.getAll("inventory")[index] ?? "")) })),
    characteristics: form.getAll("characteristicName").map((name, index) => ({ name: String(name), value: String(form.getAll("characteristicValue")[index] ?? "") })),
  };

  try {
    await saveProduct(token, payload, id);
  } catch (error) {
    return actionError(error);
  }
  revalidatePath("/", "layout");
  redirect(`/admin?${id ? "updated" : "created"}=1`);
}
