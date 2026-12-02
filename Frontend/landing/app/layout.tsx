import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SmoothScroll } from "./smooth-scroll";
import { webAppUrl } from "./web-app-url";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClothingStore — одежда из Китая в наличии в России",
  description:
    "ClothingStore закупает повседневную одежду и обувь в Китае и продаёт их из наличия в России. Посмотрите готовые образы и узнайте, из каких вещей они собраны.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" id="page-scroll-root" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: 'document.documentElement.classList.add("has-custom-scrollbar");',
          }}
        />
      </head>
      <body id="top">
        <SiteHeader webAppUrl={webAppUrl} />
        {children}
        <SmoothScroll />
      </body>
    </html>
  );
}
