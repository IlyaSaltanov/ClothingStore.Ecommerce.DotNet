"use client";

import { useEffect, useRef } from "react";
import { clamp, coastProgress, releaseDistance, sampleDragSpeed } from "./scroll-motion";

const SPRING_RATE = .015;
const MIN_THUMB_HEIGHT = 44;

type ScrollMotion =
  | { kind: "spring"; position: number; target: number; velocity: number; time: number; applied: number }
  | { kind: "coast"; from: number; distance: number; start: number; applied: number };

function usesNativeWheel(event: WheelEvent) {
  if (event.target instanceof Element && event.target.closest("input, select, textarea, [contenteditable]")) {
    return true;
  }

  for (const element of event.composedPath()) {
    if (element === document.body || element === document.documentElement) break;
    if (
      element instanceof HTMLElement &&
      element.scrollHeight > element.clientHeight &&
      /^(auto|scroll|overlay)$/.test(window.getComputedStyle(element).overflowY)
    ) {
      return true;
    }
  }

  return false;
}

export function SmoothScroll() {
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!railRef.current || !thumbRef.current || !document.scrollingElement) return;
    const rail = railRef.current;
    const thumb = thumbRef.current;
    const root = document.scrollingElement;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let frame = 0;
    let thumbFrame = 0;
    let maxScroll = 0;
    let thumbTravel = 0;
    let thumbHeight = 0;
    let animation: ScrollMotion | null = null;
    let drag: { id: number; y: number; time: number; speed: number; position: number } | null = null;

    function updateThumb() {
      thumbFrame = 0;
      const progress = maxScroll ? clamp(window.scrollY / maxScroll, 0, 1) : 0;
      thumb.style.transform = `translate3d(0, ${progress * thumbTravel}px, 0)`;
      const value = String(Math.round(progress * 100));
      if (rail.getAttribute("aria-valuenow") !== value) rail.setAttribute("aria-valuenow", value);
    }

    function scheduleThumb() {
      if (!thumbFrame) thumbFrame = window.requestAnimationFrame(updateThumb);
    }

    function measure() {
      const viewport = window.innerHeight;
      const content = root.scrollHeight;
      const nextMaxScroll = Math.max(0, content - viewport);
      const shouldHide = nextMaxScroll === 0;
      const railHeight = shouldHide || rail.hidden ? 0 : rail.clientHeight;

      maxScroll = nextMaxScroll;
      if (rail.hidden !== shouldHide) {
        rail.hidden = shouldHide;
        // When unhiding, ResizeObserver on `rail` delivers the post-layout height without a forced reflow.
        if (!shouldHide) return;
      }
      if (shouldHide || !railHeight) return;

      thumbHeight = Math.min(railHeight, Math.max(MIN_THUMB_HEIGHT, railHeight * viewport / content));
      thumbTravel = railHeight - thumbHeight;
      thumb.style.height = `${thumbHeight}px`;
      updateThumb();
    }

    function stop() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      animation = null;
      rail.removeAttribute("data-coasting");
    }

    function movePage(position: number) {
      window.scrollTo({ top: position, behavior: "instant" });
    }

    function paint(now: number) {
      if (!animation || Math.abs(window.scrollY - animation.applied) > 1) {
        stop();
        return;
      }

      let position: number;
      let finished: boolean;
      if (animation.kind === "coast") {
        const progress = coastProgress(now - animation.start);
        position = clamp(animation.from + animation.distance * progress, 0, maxScroll);
        finished = progress === 1 ||
          (position === 0 && animation.distance < 0) ||
          (position === maxScroll && animation.distance > 0);
      } else {
        const elapsed = clamp(now - animation.time, 1, 40);
        animation.target = clamp(animation.target, 0, maxScroll);
        const offset = animation.position - animation.target;
        const momentum = animation.velocity + SPRING_RATE * offset;
        const damping = Math.exp(-SPRING_RATE * elapsed);
        // A critically damped spring reaches the target without oscillating.
        animation.position = animation.target + (offset + momentum * elapsed) * damping;
        animation.velocity = (animation.velocity - SPRING_RATE * momentum * elapsed) * damping;
        animation.time = now;
        finished = Math.abs(animation.target - animation.position) < .5 && Math.abs(animation.velocity) < .012;
        position = finished ? animation.target : animation.position;
      }

      movePage(position);
      animation.applied = window.scrollY;
      if (finished) stop();
      else frame = window.requestAnimationFrame(paint);
    }

    function activeSpring() {
      return animation?.kind === "spring" && Math.abs(window.scrollY - animation.applied) <= 1 ? animation : null;
    }

    function springTo(destination: number) {
      const target = clamp(destination, 0, maxScroll);
      if (motion.matches) {
        stop();
        movePage(target);
        return;
      }

      const position = window.scrollY;
      const current = activeSpring();
      if (current) {
        current.target = target;
        if (current.velocity * (target - position) < 0) {
          current.position = position;
          current.velocity = 0;
          current.time = performance.now();
        }
        return;
      }

      stop();
      if (target === position) return;
      animation = { kind: "spring", position, target, velocity: 0, applied: position, time: performance.now() };
      frame = window.requestAnimationFrame(paint);
    }

    function onWheel(event: WheelEvent) {
      const mode = event.deltaMode;
      const { deltaX, deltaY } = event;
      if (
        motion.matches || event.defaultPrevented || !event.cancelable ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        !deltaY || Math.abs(deltaX) >= Math.abs(deltaY) || usesNativeWheel(event)
      ) return;

      const position = window.scrollY;
      const unit = mode === WheelEvent.DOM_DELTA_LINE ? 16 : mode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1;
      const delta = deltaY * unit;
      const pending = (activeSpring()?.target ?? position) - position;
      const ahead = Math.sign(pending) === Math.sign(delta) ? pending : 0;
      const limit = window.innerHeight * .92;
      const target = clamp(position + clamp(ahead + delta, -limit, limit), 0, maxScroll);
      if (!animation && target === position) return;

      event.preventDefault();
      if (!drag) springTo(target);
    }

    function startDrag(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || !thumbTravel) return;
      event.preventDefault();
      rail.focus({ preventScroll: true });
      if (event.target !== thumb) {
        const click = event.clientY - rail.getBoundingClientRect().top - thumbHeight / 2;
        springTo(click * maxScroll / thumbTravel);
        return;
      }

      drag = { id: event.pointerId, y: event.clientY, time: event.timeStamp, speed: 0, position: window.scrollY };
      rail.setPointerCapture(event.pointerId);
      rail.setAttribute("data-dragging", "");
    }

    function moveDrag(event: PointerEvent) {
      if (drag?.id !== event.pointerId || !thumbTravel) return;
      const distance = (event.clientY - drag.y) * maxScroll / thumbTravel;
      const position = clamp(drag.position + distance, 0, maxScroll);
      drag.speed = sampleDragSpeed(drag.speed, position - drag.position, event.timeStamp - drag.time);
      drag.position = position;
      drag.y = event.clientY;
      drag.time = event.timeStamp;
      movePage(position);
    }

    function endDrag(event: PointerEvent) {
      if (drag?.id !== event.pointerId) return;
      const { speed, time } = drag;
      drag = null;
      rail.removeAttribute("data-dragging");
      if (event.type !== "pointerup" || motion.matches) return;

      const from = window.scrollY;
      const limit = Math.min(window.innerHeight * .28, 260);
      const distance = clamp(releaseDistance(speed, event.timeStamp - time, limit), -from, maxScroll - from);
      if (Math.abs(distance) < 4) return;
      stop();
      animation = { kind: "coast", from, distance, start: performance.now(), applied: from };
      rail.setAttribute("data-coasting", "");
      frame = window.requestAnimationFrame(paint);
    }

    function onKey(event: KeyboardEvent) {
      const position = activeSpring()?.target ?? window.scrollY;
      const page = window.innerHeight * .9;
      let target: number;
      switch (event.key) {
        case "ArrowUp": target = position - 44; break;
        case "ArrowDown": target = position + 44; break;
        case "PageUp": target = position - page; break;
        case "PageDown": target = position + page; break;
        case " ": target = position + (event.shiftKey ? -page : page); break;
        case "Home": target = 0; break;
        case "End": target = maxScroll; break;
        default: return;
      }
      event.preventDefault();
      springTo(target);
    }

    function onPageKey(event: KeyboardEvent) {
      if (event.target !== rail) stop();
    }

    if (!root.classList.contains("has-custom-scrollbar")) {
      root.classList.add("has-custom-scrollbar");
    }
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    observer.observe(rail);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", scheduleThumb, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", stop, { capture: true, passive: true });
    window.addEventListener("keydown", onPageKey);
    motion.addEventListener("change", stop);
    rail.addEventListener("pointerdown", startDrag);
    rail.addEventListener("pointermove", moveDrag);
    rail.addEventListener("pointerup", endDrag);
    rail.addEventListener("pointercancel", endDrag);
    rail.addEventListener("lostpointercapture", endDrag);
    rail.addEventListener("keydown", onKey);

    return () => {
      stop();
      window.cancelAnimationFrame(thumbFrame);
      observer.disconnect();
      root.classList.remove("has-custom-scrollbar");
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", scheduleThumb);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("keydown", onPageKey);
      motion.removeEventListener("change", stop);
      rail.removeEventListener("pointerdown", startDrag);
      rail.removeEventListener("pointermove", moveDrag);
      rail.removeEventListener("pointerup", endDrag);
      rail.removeEventListener("pointercancel", endDrag);
      rail.removeEventListener("lostpointercapture", endDrag);
      rail.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      className="site-scrollbar"
      ref={railRef}
      role="scrollbar"
      tabIndex={0}
      aria-label="Прокрутка страницы"
      aria-controls="page-scroll-root"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      hidden
    >
      <span className="site-scrollbar-thumb" ref={thumbRef} aria-hidden="true" />
    </div>
  );
}
