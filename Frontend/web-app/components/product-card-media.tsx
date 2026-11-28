"use client";

import Image from "next/image";
import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { imageSource } from "../lib/assets";

const MAX_PREVIEW_IMAGES = 5;

type MediaState = {
  engaged: boolean;
  hovering: boolean;
  target: number;
  current: number;
  prev: number | null;
  dir: 1 | -1;
};

const initialState: MediaState = {
  engaged: false,
  hovering: false,
  target: 0,
  current: 0,
  prev: null,
  dir: 1,
};

function pointerZoneIndex(clientX: number, rect: DOMRect, count: number): number {
  if (rect.width <= 0 || count <= 1) return 0;
  const ratio = Math.min(0.999999, Math.max(0, (clientX - rect.left) / rect.width));
  return Math.floor(ratio * count);
}

function transitionMedia(state: MediaState, nextTarget: number, nextHovering: boolean, loaded: Set<number>): MediaState {
  const canDisplay = nextTarget === 0 || loaded.has(nextTarget);
  const nextCurrent = canDisplay ? nextTarget : state.current;

  if (
    state.engaged &&
    state.hovering === nextHovering &&
    state.target === nextTarget &&
    state.current === nextCurrent
  ) {
    return state;
  }

  if (nextCurrent === state.current) {
    return { ...state, engaged: true, hovering: nextHovering, target: nextTarget };
  }

  return {
    engaged: true,
    hovering: nextHovering,
    target: nextTarget,
    current: nextCurrent,
    prev: state.current,
    dir: nextCurrent > state.current ? 1 : -1,
  };
}

/** Interactive product card media scrubbing up to 5 photos horizontally on mouse hover. */
export function ProductCardMedia({
  imageUrl,
  previewImages,
  sizes,
  isNew,
  preload = false,
  eager = false,
  fetchPriority,
}: {
  imageUrl: string;
  previewImages?: string[];
  sizes: string;
  isNew?: boolean;
  preload?: boolean;
  eager?: boolean;
  fetchPriority?: "high" | "low" | "auto";
}) {
  const slides: string[] = [];
  for (const url of previewImages?.length ? previewImages : [imageUrl]) {
    const resolved = imageSource(url);
    if (resolved && !slides.includes(resolved)) slides.push(resolved);
    if (slides.length >= MAX_PREVIEW_IMAGES) break;
  }
  if (!slides.length) slides.push(imageSource(imageUrl));

  const count = slides.length;
  const loadedRef = useRef<Set<number>>(new Set([0]));
  const [state, setState] = useState<MediaState>(initialState);

  const markLoaded = useCallback((index: number) => {
    if (loadedRef.current.has(index)) return;
    loadedRef.current.add(index);
    setState((prev) => {
      if (!prev.hovering || prev.target !== index || prev.current === index) return prev;
      return {
        ...prev,
        current: index,
        prev: prev.current,
        dir: index > prev.current ? 1 : -1,
      };
    });
  }, []);

  if (count === 1) {
    const src = slides[0];
    return (
      <div className="product-plate">
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          preload={preload}
          loading={preload ? undefined : eager ? "eager" : undefined}
          fetchPriority={fetchPriority}
          unoptimized={!src.startsWith("/")}
        />
        {isNew && <span className="new-label">Новинка</span>}
      </div>
    );
  }

  const handlePointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const zone = pointerZoneIndex(event.clientX, event.currentTarget.getBoundingClientRect(), count);
    setState((prev) => transitionMedia(prev, zone, true, loadedRef.current));
  };

  const handleLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    setState((prev) => transitionMedia(prev, 0, false, loadedRef.current));
  };

  const visibleSlides = state.engaged ? slides : slides.slice(0, 1);

  return (
    <div
      className="product-plate"
      style={{ "--flip-dir": state.dir } as CSSProperties}
      onPointerEnter={handlePointer}
      onPointerMove={handlePointer}
      onPointerLeave={handleLeave}
    >
      {visibleSlides.map((src, index) => {
        const isCurrent = index === state.current;
        const isPrev = index === state.prev && index !== state.current;
        const hasFlipped = state.prev !== null;
        const className = [
          "product-slide",
          isCurrent ? "is-active" : isPrev ? "is-prev" : "",
          isCurrent && hasFlipped ? (state.dir > 0 ? "is-flip-next" : "is-flip-prev") : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div key={src} className={className} aria-hidden={index > 0 ? true : undefined}>
            <Image
              ref={(node) => {
                if (node?.complete && node.naturalWidth > 0) markLoaded(index);
              }}
              src={src}
              alt=""
              fill
              sizes={sizes}
              preload={preload && index === 0}
              loading={index === 0 ? (preload ? undefined : eager ? "eager" : undefined) : "eager"}
              fetchPriority={index === 0 ? fetchPriority : undefined}
              unoptimized={!src.startsWith("/")}
              onLoad={() => markLoaded(index)}
            />
          </div>
        );
      })}
      {isNew && <span className="new-label">Новинка</span>}
      <div className={state.hovering ? "product-progress is-visible" : "product-progress"} aria-hidden="true">
        {slides.map((src, index) => (
          <span key={src} className={index === (state.hovering ? state.target : 0) ? "is-active" : undefined} />
        ))}
      </div>
    </div>
  );
}
