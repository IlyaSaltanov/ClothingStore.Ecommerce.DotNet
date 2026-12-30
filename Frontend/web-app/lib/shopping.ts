import { customerAuthPath } from "./customer-auth";

export async function shopping<T>(customerId: string, action: string, fields: object = {}): Promise<T> {
  const response = await fetch(customerAuthPath + "/shopping", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, customerId, action }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || "Не удалось выполнить запрос. Обновите страницу.");
  return result;
}
