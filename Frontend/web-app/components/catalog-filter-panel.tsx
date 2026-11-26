"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { withQuery } from "../lib/catalog-navigation";

export function CatalogFilterPanel({ activeCount, path, baseQuery, queryKey, children }: {
  activeCount: number; path: string; baseQuery: string; queryKey: string; children: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const id = useId();

  function openDrawer() {
    form.current?.reset();
    setError("");
    const root = document.documentElement;
    root.style.setProperty("--filter-scrollbar", `${window.innerWidth - root.clientWidth}px`);
    dialog.current?.showModal();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const min = fields.get("priceMin");
    const max = fields.get("priceMax");
    if (min && max && Number(min) > Number(max)) {
      setError("Минимальная цена должна быть меньше или равна максимальной.");
      return;
    }

    const next = new URLSearchParams(baseQuery);
    for (const [name, value] of fields) {
      if (typeof value === "string" && value) next.append(name, value);
    }
    dialog.current?.close();
    router.push(withQuery(path, next), { scroll: false });
  }

  return (
    <>
      <button type="button" className="button button-outline facet-toggle" aria-haspopup="dialog" onClick={openDrawer}>
        <span className="facet-icon" aria-hidden="true" />
        Фильтры{activeCount > 0 && <span className="facet-count">{activeCount}</span>}
      </button>
      <dialog
        ref={dialog}
        className="filter-drawer"
        aria-labelledby={id}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onClose={() => {
          if (!dialog.current?.open) document.documentElement.style.removeProperty("--filter-scrollbar");
        }}
      >
        <form className="filter-form" key={queryKey} ref={form} action={path} method="get" onSubmit={submit} onChange={() => setError("")}>
          <header className="filter-heading">
            <h2 id={id}>Фильтры</h2>
            <button type="button" className="filter-close" aria-label="Закрыть фильтры" onClick={() => dialog.current?.close()}>×</button>
          </header>
          <div className="filter-body">{children}</div>
          <div className="filter-actions">
            {error && <p className="form-message form-error" role="alert">{error}</p>}
            {activeCount > 0 && <button type="button" className="button button-outline" onClick={() => {
              dialog.current?.close();
              router.push(withQuery(path, new URLSearchParams(baseQuery)), { scroll: false });
            }}>Сбросить</button>}
            <button className="button button-blue" type="submit">Показать товары</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
