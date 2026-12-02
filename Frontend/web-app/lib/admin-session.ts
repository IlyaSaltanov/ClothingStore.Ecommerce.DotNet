import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminCookie, authenticated } from "./mock-store";

export async function adminToken() {
  return (await cookies()).get(adminCookie)?.value;
}

export async function requireAdminSession() {
  const token = await adminToken();
  if (!authenticated(token)) redirect("/admin/login");
  return token!;
}
