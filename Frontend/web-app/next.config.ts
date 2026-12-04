import type { NextConfig } from "next";

const storefrontCacheControl = [
  { key: "Cache-Control", value: "private, no-cache, must-revalidate" },
];

const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/+$/, "") || "";

const config: NextConfig = {
  output: "standalone",
  ...(basePath ? { basePath } : {}),
  devIndicators: false,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 64, 96, 128, 160, 192, 256, 320, 384, 480],
  },
  async headers() {
    return [
      { source: "/", headers: storefrontCacheControl },
      { source: "/catalog/:path*", headers: storefrontCacheControl },
      { source: "/styles/:path*", headers: storefrontCacheControl },
      { source: "/products/:path*", headers: storefrontCacheControl },
    ];
  },
};

export default config;
