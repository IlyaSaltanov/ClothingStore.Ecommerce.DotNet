"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { withBasePath } from "../lib/assets";
import type { CatalogCard } from "../lib/mock-store";
import { ProductGrid } from "./shop";

type CatalogFeedProps = {
  initialItems: CatalogCard[];
  initialPage: number;
  total: number;
  apiQuery: string;
};

/** Client catalog grid with IntersectionObserver infinite scroll and bottom loading status. */
export function CatalogFeed({ initialItems, initialPage, total, apiQuery }: CatalogFeedProps) {
  const [items, setItems] = useState<CatalogCard[]>(initialItems);
  const [page, setPage] = useState(initialPage);
  const [totalCount, setTotalCount] = useState(total);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  const hasMore = items.length < totalCount;

  const loadMore = useCallback(async () => {
    if (inFlightRef.current || items.length >= totalCount) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(false);

    const nextPage = page + 1;
    const params = new URLSearchParams(apiQuery);
    params.set("page", String(nextPage));

    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const response = await fetch(`${withBasePath("/api/catalog-items")}?${params.toString()}`, {
        signal: controller.signal,
        cache: "no-cache",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = (await response.json()) as { items?: CatalogCard[]; total?: number };
      if (!Array.isArray(data.items)) throw new Error("Invalid catalog response");

      const nextItems = data.items;
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const uniqueIncoming = nextItems.filter((item) => !seen.has(item.id));
        return uniqueIncoming.length ? [...prev, ...uniqueIncoming] : prev;
      });
      setPage(nextPage);

      if (nextItems.length === 0) {
        setTotalCount(items.length);
      } else if (typeof data.total === "number") {
        setTotalCount(data.total);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(true);
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [apiQuery, items.length, page, totalCount]);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loading || error) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore();
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [error, hasMore, loadMore, loading]);

  return (
    <>
      <ProductGrid products={items} />
      {hasMore ? (
        <div ref={sentinelRef} className="catalog-loader" aria-live="polite">
          {error ? (
            <>
              <p>Не удалось загрузить следующие товары</p>
              <button type="button" className="button button-outline" onClick={() => void loadMore()}>
                Повторить
              </button>
            </>
          ) : loading ? (
            <>
              <div className="catalog-loader-row" role="status">
                <span className="catalog-spinner" aria-hidden="true" />
                <span>Загружаем ещё товары…</span>
              </div>
              <p className="catalog-progress-note">Показано {items.length} из {totalCount}</p>
            </>
          ) : (
            <p className="catalog-progress-note">Показано {items.length} из {totalCount}</p>
          )}
        </div>
      ) : (
        page > initialPage && (
          <div className="catalog-loader">
            <p className="catalog-progress-note">Показаны все товары ({items.length} из {totalCount})</p>
          </div>
        )
      )}
    </>
  );
}
