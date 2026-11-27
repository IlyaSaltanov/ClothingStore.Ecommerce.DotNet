import type { Category } from "./contract";

export type SearchParams = Record<string, string | string[] | undefined>;
export const facetNames = ["style", "gender", "size", "color", "season", "priceMin", "priceMax"] as const;
export type Collection = "new" | "popular";

export function getQuery(params: SearchParams) {
  const query = new URLSearchParams();
  for (const [key, values] of Object.entries(params)) {
    if (values === undefined) continue;
    for (const value of Array.isArray(values) ? values : [values]) query.append(key, value);
  }
  return query;
}

export function catalogHref(style?: string | null, category?: string | null) {
  if (style) return `/styles/${encodeURIComponent(style)}${category ? `/${encodeURIComponent(category)}` : ""}`;
  return category ? `/catalog/${encodeURIComponent(category)}` : "/";
}

export function withQuery(path: string, query: URLSearchParams) {
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}

export function categoryPath(categories: Category[], category: Category) {
  const parents: Category[] = [];
  let parent = categories.find(({ id }) => id === category.parentId);
  while (parent && !parents.includes(parent) && parent !== category) {
    parents.unshift(parent);
    const nextId = parent.parentId;
    parent = categories.find(({ id }) => id === nextId);
  }
  return parents;
}
