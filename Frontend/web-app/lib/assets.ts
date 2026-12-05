export const catalogAssetOrigin = "http://localhost:3001";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/+$/, "") || "";

export function withBasePath(path: string) {
  if (!basePath || !path.startsWith("/") || path === basePath || path.startsWith(`${basePath}/`)) {
    return path;
  }
  return `${basePath}${path}`;
}

export function imageSource(url: string) {
  const normalized = url.startsWith(`${catalogAssetOrigin}/images/catalog/`)
    ? url.slice(catalogAssetOrigin.length)
    : url;
  return normalized.startsWith("/images/") ? withBasePath(normalized) : normalized;
}
