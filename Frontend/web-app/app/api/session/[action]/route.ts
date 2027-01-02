import { backendBaseUrl } from "../../../../lib/backend-client";
import { type NextRequest } from "next/server";
import { customerAuthPath, type Customer, type CustomerAuthAction, type CustomerSession } from "../../../../lib/customer-auth";

const actions: ReadonlySet<string> = new Set<CustomerAuthAction>(["login", "register", "refresh", "logout"]);
const refreshCookie = "refreshToken";

export async function POST(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (!actions.has(action)) return Response.json({ message: "Страница не найдена." }, { status: 404, headers });

  const cookieOptions = `Path=${customerAuthPath}; HttpOnly; SameSite=Lax${request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https" ? "; Secure" : ""}`;
  if (action === "logout") headers.append("Set-Cookie", `shopAccess=; Max-Age=0; ${cookieOptions}`);
  const baseUrl = backendBaseUrl();
  const upstreamHeaders = new Headers();
  const origin = request.headers.get("origin");
  if (origin) upstreamHeaders.set("Origin", origin);

  let body: string | undefined;
  if (action === "register" || action === "login") {
    const contentType = request.headers.get("content-type");
    if (contentType) upstreamHeaders.set("Content-Type", contentType);
    body = await request.text();
  } else {
    const refresh = request.cookies.get(refreshCookie)?.value;
    if (!refresh && action === "refresh") {
      return Response.json({ message: "Требуется авторизация." }, { status: 401, headers });
    }
    if (refresh) upstreamHeaders.set("Cookie", `${refreshCookie}=${encodeURIComponent(refresh)}`);
  }

  const options = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) } as const;
  try {
    const response = await fetch(`${baseUrl}/api/auth/${action}`, {
      ...options, method: "POST", headers: upstreamHeaders, body,
    });
    const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
    for (const cookie of response.headers.getSetCookie()) {
      if (cookie.startsWith(`${refreshCookie}=`)) {
        let rewritten = cookie.replace(/;\s*path=\/api\/auth(?=;|$)/i, `; Path=${customerAuthPath}`);
        if (https && !/;\s*secure/i.test(rewritten)) rewritten += "; Secure";
        headers.append("Set-Cookie", rewritten);
      }
    }

    if (response.ok && (action === "login" || action === "refresh")) {
      const { accessToken, expiresIn } = await response.json() as { accessToken: string; expiresIn: number };
      const me = await fetch(`${baseUrl}/api/users/me`, {
        ...options, headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (me.ok) {
        const customer = await me.json() as Customer;
        headers.append("Set-Cookie", `shopAccess=${accessToken}; Max-Age=${expiresIn}; ${cookieOptions}`);
        return Response.json({ customer, expiresIn } satisfies CustomerSession, { headers });
      }
      return Response.json({ message: "Не удалось получить профиль." }, { status: me.status, headers });
    }

    const contentType = response.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
    return new Response(response.status === 204 ? null : await response.arrayBuffer(), { status: response.status, headers });
  } catch {
    return Response.json({ message: "Сервис входа недоступен. Попробуйте ещё раз." }, { status: 503, headers });
  }
}
