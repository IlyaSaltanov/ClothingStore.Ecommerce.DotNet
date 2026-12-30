import { withBasePath } from "./assets";

export type Customer = { id: string; email: string; name: string | null };
export type CustomerSession = { customer: Customer; expiresIn: number };
export type CustomerAuthAction = "login" | "register" | "refresh" | "logout";

export const customerAuthPath = withBasePath("/api/session");

export class CustomerAuthError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function customerAuth<T>(
  action: CustomerAuthAction,
  data?: { email: string; password: string; name?: string },
): Promise<T> {
  const response = await fetch(`${customerAuthPath}/${action}`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    ...(data && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new CustomerAuthError(response.status, body?.message || "Сервис входа недоступен. Попробуйте ещё раз.");
  }
  return response.status === 204 ? undefined as T : await response.json();
}
