import type { NextRequest } from "next/server";
import { backendBaseUrl, fetchBackendProducts } from "../../../../lib/backend-client";

const guid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });

  const token = request.cookies.get("shopAccess")?.value;
  const unauthorized = () => Response.json({ message: "Войдите в аккаунт." }, { status: 401 });
  if (!token) return unauthorized();

  const base = backendBaseUrl();
  async function send(path: string, method = "GET", data?: unknown) {
    return fetch(base + "/api/" + path, {
      method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  try {
    const profile = await send("users/me");
    if (profile.status === 401) return unauthorized();
    if (!profile.ok) throw new Error();
    const { id } = await profile.json();
    const { action, customerId, productId, size, quantity, address, paymentId, orderId } = await request.json();
    if (customerId !== id) return unauthorized();
    const cart = `carts/${id}`;
    const item = { productId, size, quantity };
    let response: Response;
    switch (action) {
      case "cart":
        response = await send(cart);
        break;
      case "add":
      case "change":
        response = await send(cart + "/items", action === "add" ? "POST" : "PATCH", item);
        break;
      case "remove":
        response = await send(cart + "/items?" + new URLSearchParams({ productId, size }), "DELETE");
        break;
      case "checkout":
        response = await send("checkouts", "POST", { customerId: id, address, method: "card" });
        break;
      case "pay":
        if (!guid.test(paymentId)) return new Response(null, { status: 400 });
        response = await send(`payments/${paymentId}/complete`, "POST", { transactionId: crypto.randomUUID() });
        break;
      case "cancel":
        if (!guid.test(orderId)) return new Response(null, { status: 400 });
        response = await send(`orders/${orderId}/cancel`, "POST");
        break;
      case "orders":
        response = await send(`customers/${id}/orders`);
        break;
      default:
        return new Response(null, { status: 400 });
    }
    const result = await response.json().catch(() => null);
    if (!response.ok) return Response.json({ message: result?.message || "Не удалось выполнить операцию." }, { status: response.status });
    if (!result) throw new Error();
    if ((action === "cart" && result.items.length) || action === "orders" || action === "checkout" || action === "pay" || action === "cancel") {
      const products = await fetchBackendProducts();
      if (!products) throw new Error();
      const byId = new Map(products.map(product => [product.id, product]));
      const enrich = (line: { productId: string; name?: string; image?: string; price?: number; inventory?: number; size: string }) => {
        const product = byId.get(line.productId);
        line.name = line.name || product?.name || "Товар недоступен";
        if (action === "cart") {
          line.image = product?.images[0]?.url;
          line.price = product?.price ?? 0;
          line.inventory = product?.sizes.find(entry => entry.size === line.size)?.inventory ?? 0;
        }
      };
      if (action === "cart") for (const line of result.items) enrich(line);
      const orders = action === "orders" ? result : action === "checkout" ? [result.order] : result.lines ? [result] : [];
      for (const order of orders) for (const line of order.lines ?? []) enrich(line);
    }
    return Response.json(result, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ message: "Не удалось связаться с магазином. Обновите страницу." }, { status: 503 });
  }
}
