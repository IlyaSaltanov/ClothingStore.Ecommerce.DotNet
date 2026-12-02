"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const navigation = [
  { id: "sourcing", label: "Как работаем" },
  { id: "looks", label: "Образы" },
  { id: "style", label: "Подбор по одной вещи" },
  { id: "faq", label: "Вопросы" },
];

function revisitAnchor(id: string, event: { preventDefault: () => void }) {
  if (window.location.pathname !== "/" || window.location.hash !== `#${id}`) return;

  const section = document.getElementById(id);
  if (!section) return;
  event.preventDefault();
  section.scrollIntoView({ block: "start", behavior: "instant" });
}

export function SiteHeader({ webAppUrl }: { webAppUrl: string }) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [activeId, setActiveId] = useState<string>();
  const [menuOpen, setMenuOpen] = useState(false);
  const currentId = pathname === "/" ? activeId : undefined;

  useEffect(() => {
    if (!menuOpen) return;
    const desktop = window.matchMedia("(min-width: 961px)");
    const onResize = () => { if (desktop.matches) setMenuOpen(false); };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && event.target instanceof Node && !headerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    desktop.addEventListener("change", onResize);
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      desktop.removeEventListener("change", onResize);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    const header = headerRef.current;
    const nav = navigationRef.current;
    const indicator = indicatorRef.current;
    if (!header || !nav || !indicator || pathname !== "/") return;

    const sections = navigation
      .map(({ id }) => document.getElementById(id))
      .filter((section) => section !== null)
      .reverse();
    const root = document.documentElement;
    let frame = 0;
    let activationOffset = 0;
    let maxScrollHeight = 0;
    let viewportHeight = 0;
    let lastActiveId: string | undefined;
    let needsIndicatorSync = true;
    let sectionBounds: { id: string; top: number; bottom: number }[] = [];
    let linkRects = new Map<string, { left: number; top: number; width: number; height: number }>();

    const syncIndicator = (id: string | undefined) => {
      if (!id) return;
      const rect = linkRects.get(id);
      if (!rect) return;
      indicator.style.left = `${rect.left}px`;
      indicator.style.top = `${rect.top}px`;
      indicator.style.width = `${rect.width}px`;
      indicator.style.height = `${rect.height}px`;
    };

    const applyActive = () => {
      const scrollY = window.scrollY;
      const activationLine = scrollY + activationOffset;
      const atPageEnd = scrollY + viewportHeight >= maxScrollHeight - 1;
      const match = sectionBounds.find(({ top, bottom }, index) => {
        const lastSectionInView = index === 0 && atPageEnd && top < scrollY + viewportHeight;
        return bottom > activationLine && (top <= activationLine || lastSectionInView);
      });
      const nextId = match?.id;
      if (nextId !== lastActiveId || needsIndicatorSync) {
        lastActiveId = nextId;
        needsIndicatorSync = false;
        syncIndicator(nextId);
        setActiveId((prev) => (prev === nextId ? prev : nextId));
      }
    };

    const measureLayout = () => {
      const scrollY = window.scrollY;
      activationOffset = header.getBoundingClientRect().bottom + 1;
      viewportHeight = root.clientHeight;
      maxScrollHeight = root.scrollHeight;
      sectionBounds = sections.map((section) => {
        const { top, bottom } = section.getBoundingClientRect();
        return { id: section.id, top: top + scrollY, bottom: bottom + scrollY };
      });
      const navBounds = nav.getBoundingClientRect();
      const nextRects = new Map<string, { left: number; top: number; width: number; height: number }>();
      for (const { id } of navigation) {
        const link = nav.querySelector<HTMLAnchorElement>(`a[href="/#${id}"]`);
        if (link) {
          const bounds = link.getBoundingClientRect();
          nextRects.set(id, {
            left: bounds.left - navBounds.left,
            top: bounds.top - navBounds.top,
            width: bounds.width,
            height: bounds.height,
          });
        }
      }
      linkRects = nextRects;
      needsIndicatorSync = true;
      applyActive();
    };

    const scheduleScrollUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        applyActive();
      });
    };

    const scheduleMeasure = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measureLayout();
      });
    };

    const resizeObserver = new ResizeObserver(scheduleMeasure);
    resizeObserver.observe(header);
    resizeObserver.observe(nav);
    resizeObserver.observe(document.body);
    window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", scheduleScrollUpdate);
      window.removeEventListener("resize", scheduleMeasure);
      window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return (
    <header className="site-header" ref={headerRef} data-menu-open={menuOpen ? "true" : undefined}>
      <div className="shell header-inner">
        <Link
          className="wordmark"
          href="/#top"
          prefetch={false}
          aria-label="ClothingStore — начало страницы"
          onNavigate={(event) => {
            setMenuOpen(false);
            revisitAnchor("top", event);
          }}
        >
          Clothing<span>Store</span>
        </Link>
        <nav id="site-nav" aria-label="Основная навигация" ref={navigationRef}>
          <span className="nav-indicator" ref={indicatorRef} aria-hidden="true" data-visible={currentId ? "" : undefined} />
          {navigation.map(({ id, label }) => (
            <Link
              key={id}
              href={`/#${id}`}
              prefetch={false}
              aria-current={currentId === id ? "location" : undefined}
              onNavigate={(event) => {
                setMenuOpen(false);
                revisitAnchor(id, event);
              }}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <a className="primary-link primary-link-accent header-cta" href={webAppUrl}>В магазин</a>
          <button
            ref={toggleRef}
            type="button"
            className="nav-toggle"
            aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M3 5.5h14M3 10h14M3 14.5h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
