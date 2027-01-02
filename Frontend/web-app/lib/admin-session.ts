import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendAdminProfile } from "./backend-client";
import { adminCookie, authenticated } from "./mock-store";

export async function adminToken() {
  return (await cookies()).get(adminCookie)?.value;
}

export async function isAdminSession(token?: string | null) {
  if (!token) return false;
  if (process.env.BACKEND_API_URL?.trim()) {
    const profile = await backendAdminProfile(token);
    return profile?.role === "admin";
  }
  return authenticated(token);
}

export async function requireAdminSession() {
  const token = await adminToken();
  if (!(await isAdminSession(token))) redirect("/admin/login");
  return token!;
}
