import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { usePreferences } from "../../api/preferences";

export type CarouselLayout =
  | "multi-browse"
  | "uncontained"
  | "uncontained-multi-aspect-ratio"
  | "hero"
  | "center-aligned-hero"
  | "full-screen";

export type CarouselAlignment = "start" | "center";

export interface CarouselItem {
  id?: string;
  visual: React.ReactNode;
  label?: string;
  alt?: string;
  aspectRatio?: string;
}

export interface CarouselProps {
  items: CarouselItem[];
  layout?: CarouselLayout;
  alignment?: CarouselAlignment;
  ariaLabel?: string;
  className?: string;
}

export const Carousel: React.FC<CarouselProps> = ({
  items,
  layout = "multi-browse",
  alignment = "start",
  ariaLabel,
  className = "",
}) => {
  const { t } = usePreferences();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const effectiveAlignment =
    layout === "center-aligned-hero" ? "center" : alignment;
  const defaultAspectRatio =
    layout === "multi-browse"
      ? "3 / 4"
      : layout === "hero" || layout === "center-aligned-hero"
        ? "16 / 9"
        : layout === "full-screen"
          ? "16 / 10"
          : "4 / 3";

  const updateCarouselState = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const viewportRect = viewport.getBoundingClientRect();
    const viewportCenter = viewportRect.left + viewport.clientWidth / 2;
    const slides = Array.from(
      viewport.querySelectorAll<HTMLElement>(".md-carousel__slide"),
    );
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    const influenceDistance = Math.max(viewport.clientWidth * 0.8, 1);

    slides.forEach((slide, index) => {
      const rect = slide.getBoundingClientRect();
      const slideCenter = rect.left + rect.width / 2;
      const distance = Math.abs(slideCenter - viewportCenter);
      const focus = Math.max(0, 1 - distance / influenceDistance);

      slide.style.setProperty(
        "--carousel-scale",
        layout === "full-screen" ? "1" : `${0.88 + focus * 0.12}`,
      );
      slide.style.setProperty(
        "--carousel-parallax",
        `${((slideCenter - viewportCenter) / influenceDistance) * -22}px`,
      );

      if (distance < closestDistance) {
        closestIndex = index;
        closestDistance = distance;
      }
    });

    setActiveIndex((current) =>
      current === closestIndex ? current : closestIndex,
    );
  }, [layout]);

  const scrollToIndex = useCallback(
    (index: number) => {
      const viewport = viewportRef.current;
      const slide = viewport?.querySelectorAll<HTMLElement>(
        ".md-carousel__slide",
      )[index];
      if (!viewport || !slide) return;

      const left =
        effectiveAlignment === "center"
          ? slide.offsetLeft - (viewport.clientWidth - slide.clientWidth) / 2
          : slide.offsetLeft;
      viewport.scrollTo({ left, behavior: "smooth" });
    },
    [effectiveAlignment],
  );

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(items.length - 1, 0)));
    updateCarouselState();
  }, [items.length, layout, effectiveAlignment, updateCarouselState]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollToIndex(Math.min(activeIndex + 1, items.length - 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollToIndex(Math.max(activeIndex - 1, 0));
    }
  };

  if (items.length === 0) return null;

  return (
    <section
      className={`md-carousel md-carousel--${layout} md-carousel--align-${effectiveAlignment} ${className}`}
      role="region"
      aria-roledescription={t("carousel")}
      aria-label={ariaLabel ?? t("Carousel")}
    >
      <div className="md-carousel__controls">
        <Button
          shape="icon"
          variant="tonal"
          icon="arrow_back"
          aria-label={t("Previous slide")}
          disabled={activeIndex === 0}
          onClick={() => scrollToIndex(activeIndex - 1)}
        />
        <Button
          shape="icon"
          variant="tonal"
          icon="arrow_forward"
          aria-label={t("Next slide")}
          disabled={activeIndex === items.length - 1}
          onClick={() => scrollToIndex(activeIndex + 1)}
        />
      </div>
      <div
        ref={viewportRef}
        className="md-carousel__viewport"
        role="group"
        aria-label={t("Slides")}
        tabIndex={0}
        onScroll={updateCarouselState}
        onKeyDown={handleKeyDown}
      >
        {items.map((item, index) => (
          <div
            key={item.id ?? `${item.label ?? "slide"}-${index}`}
            className="md-carousel__slide"
            role="group"
            aria-roledescription={t("slide")}
            aria-label={
              item.label
                ? t("Slide {index} of {total}: {label}", {
                    index: index + 1,
                    total: items.length,
                    label: item.label,
                  })
                : t("Slide {index} of {total}", {
                    index: index + 1,
                    total: items.length,
                  })
            }
          >
            <div
              className="md-carousel__item"
              style={{ aspectRatio: item.aspectRatio ?? defaultAspectRatio }}
            >
              <div
                className="md-carousel__visual"
                role={item.alt ? "img" : undefined}
                aria-label={item.alt}
              >
                <div className="md-carousel__visual-content">{item.visual}</div>
              </div>
              {item.label && (
                <div className="md-carousel__label">{item.label}</div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="md-carousel__indicators" aria-label={t("Choose slide")}>
        {items.map((item, index) => (
          <button
            key={item.id ?? `${item.label ?? "slide"}-${index}`}
            type="button"
            className="md-carousel__indicator"
            aria-label={
              item.label
                ? t("Go to slide {index}: {label}", {
                    index: index + 1,
                    label: item.label,
                  })
                : t("Go to slide {index}", { index: index + 1 })
            }
            aria-pressed={index === activeIndex}
            onClick={() => scrollToIndex(index)}
          />
        ))}
      </div>
    </section>
  );
};
