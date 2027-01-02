import {
  MockError, createCategory, createStyle, getCatalogFilters, getProduct, listAdminProducts, listCategories,
  listCollection, listProducts, listStyles, login, requireAdmin, saveProduct,
} from "../../../lib/mock-store";

type Context = { params: Promise<{ segments: string[] }> };

async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new MockError(request.url.endsWith("/auth/login") ? 401 : 400, { message: "Проверьте данные запроса." });
  }
}

function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host")?.trim();
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || url.protocol.replace(/:$/, "");
  return host ? `${proto}://${host}` : url.origin;
}

async function handle(request: Request, { params }: Context) {
  try {
    const { segments } = await params;
    const { searchParams: query } = new URL(request.url);
    const origin = requestOrigin(request);
    const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    const route = segments.join("/");
    const method = request.method;
    const ok = (value: unknown, status = 200) => Response.json(value, { status });

    if (segments[0] === "admin") await requireAdmin(token);

    switch (`${method} ${route}`) {
      case "GET styles": return ok(await listStyles());
      case "GET categories": return ok(await listCategories(query.get("style")));
      case "GET products": return ok(await listProducts(query, origin));
      case "GET catalog/filters": return ok(await getCatalogFilters(query.get("style"), query.get("category")));
      case "GET collections/new": return ok(await listCollection("new", query, origin));
      case "GET collections/popular": return ok(await listCollection("popular", query, origin));
      case "POST auth/login": return ok(login(await readJson(request)));
      case "POST admin/styles": return ok(await createStyle(token, await readJson(request)), 201);
      case "POST admin/categories": return ok(await createCategory(token, await readJson(request)), 201);
      case "GET admin/products": return ok(await listAdminProducts(token, query, origin));
      case "POST admin/products": return ok(await saveProduct(token, await readJson(request), undefined, origin), 201);
    }

    if (method === "GET" && segments.length === 2 && segments[0] === "products") {
      return ok(await getProduct(segments[1], origin));
    }
    if (method === "PUT" && segments.length === 3 && segments[0] === "admin" && segments[1] === "products") {
      return ok(await saveProduct(token, await readJson(request), segments[2], origin));
    }
    return ok({ message: "Маршрут не найден." }, 404);
  } catch (error) {
    if (error instanceof MockError) return Response.json(error.body, { status: error.status });
    throw error;
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
