export const catalogAssetOrigin = "http://localhost:3001";

export function imageSource(url: string) {
  return url.startsWith(`${catalogAssetOrigin}/images/catalog/`) ? url.slice(catalogAssetOrigin.length) : url;
}
