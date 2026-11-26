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
  const [activeId, setActiveId] = useState<string>();
  const currentId = pathname === "/" ? activeId : undefined;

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

    const scheduleUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const activationLine = header.getBoundingClientRect().bottom + 1;
        const atPageEnd = window.scrollY + root.clientHeight >= root.scrollHeight - 1;
        const section = sections.find((section, index) => {
          const { top, bottom } = section.getBoundingClientRect();
          // The last section can be visible before it reaches the header at the end of the page.
          const lastSectionInView = index === 0 && atPageEnd && top < root.clientHeight;
          return bottom > activationLine && (top <= activationLine || lastSectionInView);
        });
        const link = section && nav.querySelector<HTMLAnchorElement>(`a[href="/#${section.id}"]`);
        if (link) {
          const bounds = link.getBoundingClientRect();
          const navBounds = nav.getBoundingClientRect();
          indicator.style.left = `${bounds.left - navBounds.left}px`;
          indicator.style.top = `${bounds.top - navBounds.top}px`;
          indicator.style.width = `${bounds.width}px`;
          indicator.style.height = `${bounds.height}px`;
        }
        setActiveId(section?.id);
      });
    };

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(header);
    resizeObserver.observe(nav);
    resizeObserver.observe(document.body);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return (
    <header className="site-header" ref={headerRef}>
      <div className="shell header-inner">
        <Link
          className="wordmark"
          href="/#top"
          aria-label="ClothingStore — начало страницы"
          onNavigate={(event) => revisitAnchor("top", event)}
        >
          Clothing<span>Store</span>
        </Link>
        <nav aria-label="Основная навигация" ref={navigationRef}>
          <span className="nav-indicator" ref={indicatorRef} aria-hidden="true" data-visible={currentId ? "" : undefined} />
          {navigation.map(({ id, label }) => (
            <Link
              key={id}
              href={`/#${id}`}
              aria-current={currentId === id ? "location" : undefined}
              onNavigate={(event) => revisitAnchor(id, event)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <a className="primary-link primary-link-accent header-cta" href={webAppUrl}>В магазин</a>
      </div>
    </header>
  );
}
