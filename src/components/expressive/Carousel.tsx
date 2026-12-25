import React, { useCallback, useEffect, useRef, useState } from "react";
import { animate, useMotionValue } from "motion/react";

export type CarouselLayout =
  | "multi-browse"
  | "hero"
  | "center-aligned-hero"
  | "uncontained";

export interface CarouselItem {
  id?: string;
  visual: React.ReactNode;
  label?: string;
  alt?: string;
  onClick?: () => void;
}

export interface CarouselProps {
  items: CarouselItem[];
  layout?: CarouselLayout;
  /** Uniform height of all carousel items in px (M3 Carousel keeps height constant while morphing width) */
  height?: number;
  ariaLabel?: string;
  className?: string;
}

const GAP = 8;
const SMALL_W = 56;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function getItemWidth(
  index: number,
  progress: number,
  layout: CarouselLayout,
  containerW: number
): number {
  if (layout === "uncontained") {
    return Math.min(320, Math.max(200, containerW * 0.42));
  }

  const d = index - progress;

  if (layout === "hero") {
    const largeW = Math.max(200, containerW - SMALL_W - GAP);
    if (d <= -1) return SMALL_W;
    if (d <= 0) return lerp(SMALL_W, largeW, d + 1);
    if (d <= 1) return lerp(largeW, SMALL_W, d);
    return SMALL_W;
  }

  if (layout === "center-aligned-hero") {
    const largeW = Math.max(200, containerW - (SMALL_W + GAP) * 2);
    const absD = Math.abs(d);
    if (absD >= 1) return SMALL_W;
    return lerp(largeW, SMALL_W, absD);
  }

  // multi-browse (default M3 Carousel)
  const largeW = Math.min(360, Math.max(180, containerW * 0.48));
  const mediumW = Math.min(200, Math.max(110, containerW * 0.25));
  if (d <= -1) return SMALL_W;
  if (d <= 0) return lerp(SMALL_W, largeW, d + 1);
  if (d <= 1) return lerp(largeW, mediumW, d);
  if (d <= 2) return lerp(mediumW, SMALL_W, d - 1);
  return SMALL_W;
}

export const Carousel: React.FC<CarouselProps> = ({
  items,
  layout = "multi-browse",
  height = 264,
  ariaLabel = "Carousel",
  className = "",
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [containerW, setContainerW] = useState(720);
  const [progress, setProgress] = useState(0);

  const progressMV = useMotionValue(0);
  const animRef = useRef<ReturnType<typeof animate> | null>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startProgress: number;
  }>({ active: false, moved: false, startX: 0, startProgress: 0 });

  useEffect(() => {
    const unsub = progressMV.on("change", (v) => {
      setProgress(v);
    });
    return () => unsub();
  }, [progressMV]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setContainerW(el.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxIndex = Math.max(0, items.length - 1);

  useEffect(() => {
    const clamped = Math.min(progressMV.get(), maxIndex);
    progressMV.set(clamped);
    setProgress(clamped);
  }, [maxIndex, layout, progressMV]);

  const snapTo = useCallback(
    (targetIndex: number) => {
      const clamped = Math.max(0, Math.min(maxIndex, Math.round(targetIndex)));
      animRef.current?.stop();
      animRef.current = animate(progressMV, clamped, {
        type: "spring",
        stiffness: 340,
        damping: 32,
        mass: 0.8,
      });
    },
    [maxIndex, progressMV]
  );

  const wheelTimerRef = useRef<number | null>(null);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Support horizontal trackpad/wheel or Shift+wheel
    const delta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY)
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0;
    if (delta === 0) return;
    e.preventDefault();

    animRef.current?.stop();
    const stepPx = layout === "hero" ? containerW * 0.65 : 220;
    const next = Math.max(
      0,
      Math.min(maxIndex, progressMV.get() + delta / stepPx)
    );
    progressMV.set(next);

    if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = window.setTimeout(() => {
      snapTo(progressMV.get());
    }, 120);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    animRef.current?.stop();
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startProgress: progressMV.get(),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (!dragRef.current.moved && Math.abs(dx) > 4) {
      dragRef.current.moved = true;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    if (!dragRef.current.moved) return;
    const stepPx = layout === "hero" ? containerW * 0.65 : 220;
    const next = Math.max(
      0,
      Math.min(maxIndex, dragRef.current.startProgress - dx / stepPx)
    );
    progressMV.set(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (dragRef.current.moved) {
      snapTo(progressMV.get());
      window.setTimeout(() => {
        dragRef.current.moved = false;
      }, 0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      snapTo(Math.round(progressMV.get()) + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      snapTo(Math.round(progressMV.get()) - 1);
    }
  };

  if (items.length === 0) return null;

  // Compute each item's width and cumulative x position
  const widths = items.map((_, i) =>
    getItemWidth(i, progress, layout, containerW)
  );
  const offsets: number[] = [];
  let cursor = 0;
  for (let i = 0; i < widths.length; i++) {
    offsets.push(cursor);
    cursor += widths[i] + (i < widths.length - 1 ? GAP : 0);
  }
  const totalTrackW = cursor;

  // Interpolate focal item's start & width for smooth track translation
  const floorIdx = Math.floor(progress);
  const ceilIdx = Math.min(maxIndex, floorIdx + 1);
  const frac = progress - floorIdx;
  const focalStart = lerp(offsets[floorIdx] ?? 0, offsets[ceilIdx] ?? 0, frac);
  const focalWidth = lerp(widths[floorIdx] ?? SMALL_W, widths[ceilIdx] ?? SMALL_W, frac);

  let translateX = 0;
  if (layout === "center-aligned-hero") {
    translateX = containerW / 2 - (focalStart + focalWidth / 2);
  } else {
    const raw = -focalStart;
    const minTranslate = Math.min(0, containerW - totalTrackW);
    translateX = Math.max(minTranslate, Math.min(0, raw));
  }

  return (
    <section
      ref={rootRef}
      className={`md-carousel md-carousel--${layout} ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div
        className="md-carousel__track"
        style={{
          height,
          transform: `translate3d(${translateX.toFixed(2)}px, 0, 0)`,
        }}
      >
        {items.map((item, index) => {
          const w = widths[index];
          // Fade out label smoothly when item is squished to Small
          const labelOpacity = Math.max(0, Math.min(1, (w - 105) / 55));

          return (
            <div
              key={item.id ?? `${item.label ?? "slide"}-${index}`}
              className="md-carousel__item"
              style={{ width: w, height }}
              role="group"
              aria-roledescription="slide"
              aria-label={item.label ?? item.alt ?? `Slide ${index + 1}`}
              onClick={() => {
                if (!dragRef.current.moved) {
                  snapTo(index);
                  item.onClick?.();
                }
              }}
            >
              <div
                className="md-carousel__visual"
                role={item.alt ? "img" : undefined}
                aria-label={item.alt}
              >
                {item.visual}
              </div>
              {item.label && (
                <div
                  className="md-carousel__label"
                  style={{ opacity: labelOpacity }}
                >
                  {item.label}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
