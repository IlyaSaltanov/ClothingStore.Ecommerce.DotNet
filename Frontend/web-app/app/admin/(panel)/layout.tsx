import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdminSession } from "../../../lib/admin-session";
import { signOut } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdminSession();
  return (
    <div className="shell admin-shell">
      <div className="admin-strip">
        <nav aria-label="Панель администратора">
          <Link href="/admin">Товары</Link>
          <Link href="/admin/styles">Стили</Link>
          <Link href="/admin/categories">Категории</Link>
        </nav>
        <form action={signOut}><button className="text-link" type="submit">Выйти</button></form>
      </div>
      {children}
    </div>
  );
}
