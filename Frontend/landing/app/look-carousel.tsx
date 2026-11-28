"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { looks } from "./looks";
import { clamp, coastProgress, releaseDistance, sampleDragSpeed } from "./scroll-motion";

type Look = (typeof looks)[number];
type CarouselControls = {
  step: (direction: -1 | 1) => void;
  reveal: (index: number) => void;
};
type Drag = {
  id: number;
  x: number;
  y: number;
  time: number;
  speed: number;
  active: boolean;
};

const MOUSE_DRAG_GAIN = 1.14;
const MAX_COAST = .38;
const PAGE_SCROLL_RATIO = .9;

function wrap(value: number, length: number) {
  return ((value % length) + length) % length;
}

export function LookCarousel({
  selected,
  onSelect,
}: {
  selected: Look;
  onSelect: (look: Look) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const controls = useRef<CarouselControls>(null);
  const [eagerImages, setEagerImages] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || eagerImages) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEagerImages(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [eagerImages]);

  useEffect(() => {
    if (!viewportRef.current || !trackRef.current) return;
    const viewport = viewportRef.current;
    const track = trackRef.current;

    const cards = Array.from(track.children) as HTMLLIElement[];
    const paintedShifts = cards.map(() => Number.NaN);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cardWidth = 0;
    let spacing = 0;
    let viewportTop = 0;
    let viewportHeight = 0;
    let viewportWidth = 0;
    let phase = 0;
    let frame = 0;
    let paintedOffset = Number.NaN;
    let paintedSpacing = 0;
    let transition: { start: number; from: number; to: number; coast: boolean } | null = null;
    let gesture: Drag | null = null;
    let ignoreClick = false;

    function scrollOffset() {
      if (motion.matches || !spacing) return 0;
      const top = viewportTop - window.scrollY;
      const screen = window.innerHeight;
      const distance = clamp(screen * .88 - top, 0, screen * .72 + viewportHeight);
      return distance * PAGE_SCROLL_RATIO / spacing;
    }

    function position(index: number, offset: number) {
      // Wrap each real card through the gap just outside the left edge.
      return wrap(index - offset + 1, cards.length) - 1;
    }

    function draw() {
      const offset = phase + scrollOffset();
      if (offset === paintedOffset && spacing === paintedSpacing) return;
      paintedOffset = offset;
      paintedSpacing = spacing;
      cards.forEach((card, index) => {
        const shift = (position(index, offset) - index) * spacing;
        if (paintedShifts[index] !== shift) {
          paintedShifts[index] = shift;
          card.style.transform = `translate3d(${shift}px, 0, 0)`;
        }
      });
    }

    function update(now: number) {
      frame = 0;
      if (transition) {
        const elapsed = Math.max(0, now - transition.start);
        const fraction = motion.matches ? 1 : transition.coast
          ? coastProgress(elapsed)
          : 1 - (1 - Math.min(elapsed / 240, 1)) ** 3;
        phase = transition.from + (transition.to - transition.from) * fraction;
        if (fraction < 1) queueDraw();
        else transition = null;
      }
      draw();
    }

    function queueDraw() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    function animateTo(target: number, coast = false) {
      transition = { start: performance.now(), from: phase, to: target, coast };
      queueDraw();
    }

    function measure() {
      const bounds = viewport.getBoundingClientRect();
      viewportTop = bounds.top + window.scrollY;
      viewportHeight = bounds.height;
      viewportWidth = viewport.clientWidth;
      cardWidth = cards[0].getBoundingClientRect().width;
      spacing = cardWidth + Number.parseFloat(getComputedStyle(track).columnGap);
      queueDraw();
    }

    function startDrag(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return;
      ignoreClick = false;
      transition = null;
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
        speed: 0,
        active: false,
      };
      const target = event.target as Element;
      (target.closest("button") ?? viewport).setPointerCapture(event.pointerId);
    }

    function drag(event: PointerEvent) {
      if (gesture?.id !== event.pointerId || !spacing) return;
      const delta = event.clientX - gesture.x;
      if (!gesture.active) {
        if (Math.abs(delta) < 6 || Math.abs(delta) < Math.abs(event.clientY - gesture.y)) return;
        gesture.active = true;
        ignoreClick = true;
        viewport.setPointerCapture(event.pointerId);
        viewport.setAttribute("data-dragging", "");
      }
      const gain = event.pointerType === "mouse" && !motion.matches ? MOUSE_DRAG_GAIN : 1;
      const movement = -delta * gain / spacing;
      gesture.speed = sampleDragSpeed(gesture.speed, movement, event.timeStamp - gesture.time);
      phase += movement;
      gesture.x = event.clientX;
      gesture.time = event.timeStamp;
      queueDraw();
    }

    function endDrag(event: PointerEvent) {
      if (gesture?.id !== event.pointerId) return;
      if (gesture.active && event.type === "pointerup" && event.pointerType === "mouse" && !motion.matches) {
        const coast = releaseDistance(gesture.speed, event.timeStamp - gesture.time, MAX_COAST);
        if (Math.abs(coast) > .015) animateTo(phase + coast, true);
      }
      gesture = null;
      viewport.removeAttribute("data-dragging");
    }

    function suppressDragClick(event: MouseEvent) {
      if (event.detail && ignoreClick) {
        event.preventDefault();
        event.stopPropagation();
        ignoreClick = false;
      }
    }

    controls.current = {
      step(direction) {
        const scroll = scrollOffset();
        const current = (transition?.to ?? phase) + scroll;
        const next = direction > 0 ? Math.floor(current + .01) + 1 : Math.ceil(current - .01) - 1;
        animateTo(next - scroll);
      },
      reveal(index) {
        transition = null;
        const left = position(index, phase + scrollOffset());
        if (left < 0 || left * spacing + cardWidth > viewportWidth) phase += left;
        draw();
      },
    };

    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(document.body);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", queueDraw, { passive: true });
    motion.addEventListener("change", queueDraw);
    viewport.addEventListener("pointerdown", startDrag);
    viewport.addEventListener("pointermove", drag);
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointercancel", endDrag);
    viewport.addEventListener("click", suppressDragClick, true);

    return () => {
      controls.current = null;
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", queueDraw);
      motion.removeEventListener("change", queueDraw);
      viewport.removeEventListener("pointerdown", startDrag);
      viewport.removeEventListener("pointermove", drag);
      viewport.removeEventListener("pointerup", endDrag);
      viewport.removeEventListener("pointercancel", endDrag);
      viewport.removeEventListener("click", suppressDragClick, true);
    };
  }, []);

  return (
    <>
      <header className="shell collection-header">
        <h2 id="looks-title">Готовые образы</h2>
        <div className="carousel-controls" role="group" aria-label="Листать образы">
          <button type="button" aria-label="Предыдущий образ" aria-controls="look-slides" onClick={() => { setEagerImages(true); controls.current?.step(-1); }}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" aria-label="Следующий образ" aria-controls="look-slides" onClick={() => { setEagerImages(true); controls.current?.step(1); }}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </header>
      <div className="look-viewport" id="look-slides" ref={viewportRef}>
        <ul className="look-grid" role="list" aria-label="Выбор образа" ref={trackRef}>
          {looks.map((look, index) => (
            <li key={look.number}>
              <button
                type="button"
                className="look-card"
                aria-pressed={look === selected}
                aria-controls="look-details"
                onClick={() => onSelect(look)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) controls.current?.reveal(index);
                }}
              >
                <span className="look-card-photo">
                  <span className="look-number" aria-hidden="true">{look.number}</span>
                  <Image
                    src={look.image}
                    alt=""
                    draggable={false}
                    loading={eagerImages ? "eager" : "lazy"}
                    fetchPriority="low"
                    sizes="(max-width: 520px) 42vw, (max-width: 900px) 22vw, 13vw"
                  />
                </span>
                <span className="look-card-caption">
                  <strong>{look.name}</strong>
                  <span className="look-card-summary">{look.summary}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
