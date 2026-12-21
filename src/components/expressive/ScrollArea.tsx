import React, { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "motion/react";

export interface ScrollAreaProps {
  children: React.ReactNode;
  /** Scroll direction. Horizontal mode maps vertical mouse-wheel movement to horizontal scrolling. */
  orientation?: "vertical" | "horizontal";
  /** Maximum height of the scrollable container */
  maxHeight?: number | string;
  /** Maximum stretch ratio at boundary (e.g. 0.12 = 12% stretch) */
  maxStretch?: number;
  /** Enable/disable boundary stretch effect */
  stretchEnabled?: boolean;
  /** Keep scrollbar visible even when idle */
  alwaysShowScrollbar?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onContextMenu?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  viewportRef?: React.RefObject<HTMLDivElement | null>;
}

export const ScrollArea: React.FC<ScrollAreaProps> = ({
  children,
  orientation = "vertical",
  maxHeight = "100%",
  maxStretch = 0.12,
  stretchEnabled = true,
  alwaysShowScrollbar = false,
  className = "",
  style,
  onClick,
  onContextMenu,
  onScroll,
  viewportRef: externalViewportRef,
}) => {
  const internalViewportRef = useRef<HTMLDivElement>(null);
  const viewportRef = externalViewportRef ?? internalViewportRef;
  const stretchTimeoutRef = useRef<number | null>(null);
  const hideTimeoutRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startPosition: number;
    startScroll: number;
  }>({ dragging: false, startPosition: 0, startScroll: 0 });

  const [thumb, setThumb] = useState({
    height: 40,
    top: 0,
    width: 40,
    left: 0,
    scrollable: false,
  });
  const [activeScroll, setActiveScroll] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [stretchEdge, setStretchEdge] = useState<"top" | "bottom">("top");

  // Motion value for smooth spring-back stretch (1 = normal, >1 = stretched)
  const scaleY = useMotionValue(1);
  const stretchAccumRef = useRef(0);

  const updateThumb = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const horizontal = orientation === "horizontal";
    const viewportSize = horizontal ? el.clientWidth : el.clientHeight;
    const contentSize = horizontal ? el.scrollWidth : el.scrollHeight;
    const scrollPosition = horizontal ? el.scrollLeft : el.scrollTop;
    const scrollable = contentSize > viewportSize + 1;
    if (!scrollable) {
      setThumb({
        height: 0,
        top: 0,
        width: 0,
        left: 0,
        scrollable: false,
      });
      return;
    }

    const trackPadding = 8;
    const trackSize = Math.max(24, viewportSize - trackPadding * 2);
    const ratio = viewportSize / contentSize;
    const thumbSize = Math.max(32, Math.round(trackSize * ratio));
    const maxScroll = contentSize - viewportSize;
    const maxThumbPosition = trackSize - thumbSize;
    const thumbPosition =
      maxScroll > 0
        ? Math.round((scrollPosition / maxScroll) * maxThumbPosition)
        : 0;

    setThumb(
      horizontal
        ? {
            height: 6,
            top: 0,
            width: thumbSize,
            left: thumbPosition,
            scrollable: true,
          }
        : {
            height: thumbSize,
            top: thumbPosition,
            width: 6,
            left: 0,
            scrollable: true,
          },
    );
  }, [orientation]);

  useEffect(() => {
    updateThumb();
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateThumb);
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }
    return () => ro.disconnect();
  }, [updateThumb, children]);

  const revealScrollbar = useCallback(() => {
    setActiveScroll(true);
    if (hideTimeoutRef.current) {
      window.clearTimeout(hideTimeoutRef.current);
    }
    hideTimeoutRef.current = window.setTimeout(() => {
      setActiveScroll(false);
    }, 950);
  }, []);

  const releaseStretch = useCallback(() => {
    stretchAccumRef.current = 0;
    animate(scaleY, 1, {
      type: "spring",
      stiffness: 380,
      damping: 24,
      mass: 0.7,
    });
  }, [scaleY]);

  const applyStretch = useCallback(
    (delta: number, edge: "top" | "bottom") => {
      if (!stretchEnabled) return;
      setStretchEdge(edge);
      // Rubber-band resistance curve: asymptotically approaches maxStretch
      stretchAccumRef.current = Math.min(
        420,
        stretchAccumRef.current + Math.abs(delta) * 0.65
      );
      const progress = 1 - Math.exp(-stretchAccumRef.current / 140);
      const nextScale = 1 + maxStretch * progress;
      scaleY.set(nextScale);

      if (stretchTimeoutRef.current) {
        window.clearTimeout(stretchTimeoutRef.current);
      }
      stretchTimeoutRef.current = window.setTimeout(releaseStretch, 130);
    },
    [stretchEnabled, maxStretch, scaleY, releaseStretch]
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = viewportRef.current;
    if (!el) return;
    revealScrollbar();

    if (orientation === "horizontal") {
      const maxScrollLeft = el.scrollWidth - el.clientWidth;
      if (maxScrollLeft <= 1) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const nextScrollLeft = Math.max(
        0,
        Math.min(maxScrollLeft, el.scrollLeft + delta),
      );
      if (nextScrollLeft !== el.scrollLeft) {
        e.preventDefault();
        el.scrollLeft = nextScrollLeft;
      }
      return;
    }

    if (!stretchEnabled) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const atTop = scrollTop <= 0.5;
    const atBottom = scrollTop + clientHeight >= scrollHeight - 0.5;

    if (atTop && e.deltaY < 0) {
      applyStretch(e.deltaY, "top");
    } else if (atBottom && e.deltaY > 0) {
      applyStretch(e.deltaY, "bottom");
    } else if (stretchAccumRef.current > 0) {
      releaseStretch();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
    revealScrollbar();
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = viewportRef.current;
    if (!el) return;
    if (orientation === "horizontal") return;
    if (touchStartYRef.current === null) return;
    const currentY = e.touches[0]?.clientY ?? touchStartYRef.current;
    const dy = touchStartYRef.current - currentY;
    touchStartYRef.current = currentY;

    const { scrollTop, scrollHeight, clientHeight } = el;
    const atTop = scrollTop <= 0.5;
    const atBottom = scrollTop + clientHeight >= scrollHeight - 0.5;

    if (atTop && dy < 0) {
      applyStretch(dy, "top");
    } else if (atBottom && dy > 0) {
      applyStretch(dy, "bottom");
    }
  };

  const handleTouchEnd = () => {
    touchStartYRef.current = null;
    if (stretchAccumRef.current > 0) {
      releaseStretch();
    }
  };

  // Interactive scrollbar thumb dragging
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragStateRef.current.dragging) return;
      const el = viewportRef.current;
      if (!el) return;
      if (orientation === "horizontal") {
        const trackWidth = Math.max(24, el.clientWidth - 16);
        const maxThumbLeft = Math.max(1, trackWidth - thumb.width);
        const maxScroll = el.scrollWidth - el.clientWidth;
        const deltaX = e.clientX - dragStateRef.current.startPosition;
        const scrollDelta = (deltaX / maxThumbLeft) * maxScroll;
        el.scrollLeft = dragStateRef.current.startScroll + scrollDelta;
      } else {
        const trackHeight = Math.max(24, el.clientHeight - 16);
        const maxThumbTop = Math.max(1, trackHeight - thumb.height);
        const maxScroll = el.scrollHeight - el.clientHeight;
        const deltaY = e.clientY - dragStateRef.current.startPosition;
        const scrollDelta = (deltaY / maxThumbTop) * maxScroll;
        el.scrollTop = dragStateRef.current.startScroll + scrollDelta;
      }
      revealScrollbar();
    };

    const onMouseUp = () => {
      if (dragStateRef.current.dragging) {
        dragStateRef.current.dragging = false;
        setIsDragging(false);
      }
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [orientation, thumb.height, thumb.width, revealScrollbar]);

  const handleThumbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = viewportRef.current;
    if (!el) return;
    dragStateRef.current = orientation === "horizontal"
      ? {
          dragging: true,
          startPosition: e.clientX,
          startScroll: el.scrollLeft,
        }
      : {
          dragging: true,
          startPosition: e.clientY,
          startScroll: el.scrollTop,
        };
    setIsDragging(true);
    revealScrollbar();
  };

  const showThumb =
    thumb.scrollable && (alwaysShowScrollbar || activeScroll || isDragging);

  return (
    <div
      className={`md-scroll-area ${isDragging ? "is-dragging" : ""} ${className}`}
      style={{ ...(orientation === "vertical" ? { maxHeight } : {}), ...style }}
      onMouseEnter={() => setActiveScroll(true)}
      onMouseLeave={() => {
        if (!isDragging) setActiveScroll(false);
      }}
    >
      <div
        ref={viewportRef}
        className={`md-scroll-viewport ${orientation === "horizontal" ? "is-horizontal" : ""}`}
        style={orientation === "vertical" ? { maxHeight } : undefined}
        onScroll={(e) => {
          updateThumb();
          revealScrollbar();
          onScroll?.(e);
        }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={onClick}
        onContextMenu={onContextMenu}
      >
        <motion.div
          className={`md-scroll-content ${orientation === "horizontal" ? "is-horizontal" : ""}`}
          style={{
            scaleY,
            transformOrigin:
              stretchEdge === "top" ? "top center" : "bottom center",
          }}
        >
          {children}
        </motion.div>
      </div>

      {thumb.scrollable && (
        <div
          className={`md-scroll-track ${showThumb ? "is-visible" : ""}`}
          data-orientation={orientation}
          aria-hidden="true"
        >
          <motion.div
            className="md-scroll-thumb"
            onMouseDown={handleThumbMouseDown}
            animate={{
              ...(orientation === "horizontal"
                ? {
                    x: thumb.left,
                    width: thumb.width,
                    height: isDragging ? 8 : 6,
                  }
                : {
                    y: thumb.top,
                    height: thumb.height,
                    width: isDragging ? 8 : 6,
                  }),
            }}
            transition={{
              x: { type: "spring", stiffness: 520, damping: 38, mass: 0.4 },
              y: { type: "spring", stiffness: 520, damping: 38, mass: 0.4 },
              height: { duration: 0.15 },
              width: { type: "spring", stiffness: 450, damping: 28 },
            }}
          />
        </div>
      )}
    </div>
  );
};
