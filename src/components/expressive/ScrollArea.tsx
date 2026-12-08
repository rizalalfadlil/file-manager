import React, { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "motion/react";

export interface ScrollAreaProps {
  children: React.ReactNode;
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

}

export const ScrollArea: React.FC<ScrollAreaProps> = ({
  children,
  maxHeight = "100%",
  maxStretch = 0.12,
  stretchEnabled = true,
  alwaysShowScrollbar = false,
  className = "",
  style,
  onClick,
  onContextMenu
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stretchTimeoutRef = useRef<number | null>(null);
  const hideTimeoutRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startY: number;
    startScrollTop: number;
  }>({ dragging: false, startY: 0, startScrollTop: 0 });

  const [thumb, setThumb] = useState({
    height: 40,
    top: 0,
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
    const { scrollTop, scrollHeight, clientHeight } = el;
    const scrollable = scrollHeight > clientHeight + 1;
    if (!scrollable) {
      setThumb({ height: 0, top: 0, scrollable: false });
      return;
    }

    const trackPadding = 8;
    const trackHeight = Math.max(24, clientHeight - trackPadding * 2);
    const ratio = clientHeight / scrollHeight;
    const thumbHeight = Math.max(32, Math.round(trackHeight * ratio));
    const maxScroll = scrollHeight - clientHeight;
    const maxThumbTop = trackHeight - thumbHeight;
    const thumbTop =
      maxScroll > 0 ? Math.round((scrollTop / maxScroll) * maxThumbTop) : 0;

    setThumb({ height: thumbHeight, top: thumbTop, scrollable: true });
  }, []);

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
    if (!el || touchStartYRef.current === null) return;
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
      const trackHeight = Math.max(24, el.clientHeight - 16);
      const maxThumbTop = Math.max(1, trackHeight - thumb.height);
      const maxScroll = el.scrollHeight - el.clientHeight;
      const deltaY = e.clientY - dragStateRef.current.startY;
      const scrollDelta = (deltaY / maxThumbTop) * maxScroll;
      el.scrollTop = dragStateRef.current.startScrollTop + scrollDelta;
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
  }, [thumb.height, revealScrollbar]);

  const handleThumbMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = viewportRef.current;
    if (!el) return;
    dragStateRef.current = {
      dragging: true,
      startY: e.clientY,
      startScrollTop: el.scrollTop,
    };
    setIsDragging(true);
    revealScrollbar();
  };

  const showThumb =
    thumb.scrollable && (alwaysShowScrollbar || activeScroll || isDragging);

  return (
    <div
      className={`md-scroll-area ${isDragging ? "is-dragging" : ""} ${className}`}
      style={{ maxHeight, ...style }}
      onMouseEnter={() => setActiveScroll(true)}
      onMouseLeave={() => {
        if (!isDragging) setActiveScroll(false);
      }}
    >
      <div
        ref={viewportRef}
        className="md-scroll-viewport"
        style={{ maxHeight }}
        onScroll={() => {
          updateThumb();
          revealScrollbar();
        }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={onClick}
        onContextMenu={onContextMenu}
      >
        <motion.div
          className="md-scroll-content"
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
          aria-hidden="true"
        >
          <motion.div
            className="md-scroll-thumb"
            onMouseDown={handleThumbMouseDown}
            animate={{
              y: thumb.top,
              height: thumb.height,
              width: isDragging ? 8 : 6,
            }}
            transition={{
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
