import Link from "next/link";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { CatalogSearch, SearchForm } from "../components/catalog-search";
import { AccountLink, CustomerSessionProvider } from "../components/customer-session";
import { Wordmark } from "../components/shop";
import { adminToken, isAdminSession } from "../lib/admin-session";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ClothingStore — одежда на каждый день", template: "%s · ClothingStore" },
  description: "Одежда, кроссовки и аксессуары. Выберите свой стиль и посмотрите вещи в наличии.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/+$/, "") || "";
  const landingUrl =
    process.env.LANDING_URL?.trim() ||
    process.env.NEXT_PUBLIC_LANDING_URL?.trim() ||
    (basePath ? "/" : "http://localhost:3002");
  const adminSignedIn = await isAdminSession(await adminToken());
  return (
    <html lang="ru">
      <body>
        <a className="skip-link" href="#main-content">К содержанию</a>
        <CustomerSessionProvider>
          <header className="app-bar">
            <div className="shell app-bar-inner">
              <Wordmark />
              <Suspense fallback={<SearchForm />}><CatalogSearch /></Suspense>
              <nav className="shop-links" aria-label="Покупки">
                <Link href="/outfit">Образ</Link>
                <Link href="/cart">Корзина</Link>
                <AccountLink adminSignedIn={adminSignedIn} />
              </nav>
            </div>
          </header>
          <main id="main-content">{children}</main>
        </CustomerSessionProvider>
        <footer className="app-footer">
          <div className="shell footer-inner">
            <small>© ClothingStore</small>
            <a href={landingUrl}>О магазине</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
