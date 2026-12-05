import React from "react";

export type ExpressiveShapeName =
  | "squircle"
  | "cookie-4"
  | "cookie-6"
  | "cookie-9"
  | "cookie-12"
  | "ghost"
  | "soft-burst"
  | "flower"
  | "arch"
  | "slanted"
  | "gem"
  | "bun";

export interface ShapeDefinition {
  name: ExpressiveShapeName;
  label: string;
  path: string;
}

/**
 * Generates a smooth scalloped "cookie" / starburst SVG path in a 100x100 viewBox.
 * Uses polar harmonic modulation converted to smooth cubic Bezier curves.
 */
function buildScallopPath(
  lobes: number,
  outerR: number,
  innerR: number,
  phaseDeg = -90
): string {
  const cx = 50;
  const cy = 50;
  const steps = lobes * 2;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < steps; i++) {
    const angle = ((i * 360) / steps + phaseDeg) * (Math.PI / 180);
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push({
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    });
  }

  // Catmull-Rom to Cubic Bezier for ultra-smooth organic curves
  let d = "";
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    if (i === 0) {
      d += `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} `;
    }
    d += `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} `;
  }
  return d + "Z";
}

export const SHAPE_PATHS: Record<ExpressiveShapeName, string> = {
  // Superellipse squircle
  squircle:
    "M 50,4 C 82,4 96,18 96,50 C 96,82 82,96 50,96 C 18,96 4,82 4,50 C 4,18 18,4 50,4 Z",

  // 4-sided rounded cookie / clover
  "cookie-4": buildScallopPath(4, 46, 33, -45),

  // 6-sided cookie
  "cookie-6": buildScallopPath(6, 46, 36, -90),

  // 9-sided scalloped cookie
  "cookie-9": buildScallopPath(9, 46, 38.5, -90),

  // 12-sided scalloped cookie
  "cookie-12": buildScallopPath(12, 46, 40, -90),

  // Playful Material Expressive Ghost
  ghost:
    "M 50,6 C 75,6 90,22 90,48 L 90,78 C 90,88 81,93 74,88 C 69,84 65,84 60,89 C 54,95 46,95 40,89 C 35,84 31,84 26,88 C 19,93 10,88 10,78 L 10,48 C 10,22 25,6 50,6 Z",

  // Soft 8-point starburst
  "soft-burst": buildScallopPath(8, 47, 31, -90),

  // 5-petal expressive flower
  flower: buildScallopPath(5, 46, 31, -90),

  // Dome / Arch
  arch:
    "M 50,6 C 76,6 92,24 92,50 L 92,80 C 92,89 85,94 76,94 L 24,94 C 15,94 8,89 8,80 L 8,50 C 8,24 24,6 50,6 Z",

  // Slanted soft pill-parallelogram
  slanted:
    "M 28,12 L 82,12 C 92,12 97,20 93,30 L 78,78 C 75,85 69,88 62,88 L 18,88 C 8,88 3,80 7,70 L 22,22 C 25,15 31,12 28,12 Z",

  // Soft Gem / Diamond
  gem:
    "M 50,5 C 58,5 64,9 72,17 L 83,28 C 91,36 95,42 95,50 C 95,58 91,64 83,72 L 72,83 C 64,91 58,95 50,95 C 42,95 36,91 28,83 L 17,72 C 9,64 5,58 5,50 C 5,42 9,36 17,28 L 28,17 C 36,9 42,5 50,5 Z",

  // Organic Bun / Double-pillow
  bun:
    "M 28,10 C 38,10 44,16 50,16 C 56,16 62,10 72,10 C 86,10 94,24 94,50 C 94,76 86,90 72,90 C 62,90 56,84 50,84 C 44,84 38,90 28,90 C 14,90 6,76 6,50 C 6,24 14,10 28,10 Z",
};

export const EXPRESSIVE_SHAPES: ShapeDefinition[] = [
  { name: "squircle", label: "Squircle", path: SHAPE_PATHS.squircle },
  { name: "cookie-4", label: "Cookie 4", path: SHAPE_PATHS["cookie-4"] },
  { name: "cookie-6", label: "Cookie 6", path: SHAPE_PATHS["cookie-6"] },
  { name: "cookie-9", label: "Cookie 9", path: SHAPE_PATHS["cookie-9"] },
  { name: "cookie-12", label: "Cookie 12", path: SHAPE_PATHS["cookie-12"] },
  { name: "ghost", label: "Ghost", path: SHAPE_PATHS.ghost },
  { name: "soft-burst", label: "Soft Burst", path: SHAPE_PATHS["soft-burst"] },
  { name: "flower", label: "Flower", path: SHAPE_PATHS.flower },
  { name: "arch", label: "Arch", path: SHAPE_PATHS.arch },
  { name: "slanted", label: "Slanted", path: SHAPE_PATHS.slanted },
  { name: "gem", label: "Gem", path: SHAPE_PATHS.gem },
  { name: "bun", label: "Bun", path: SHAPE_PATHS.bun },
];

export interface ExpressiveShapeProps {
  shape: ExpressiveShapeName;
  size?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const ExpressiveShape: React.FC<ExpressiveShapeProps> = ({
  shape,
  size = 64,
  fill = "var(--md-sys-color-primary-container)",
  stroke = "none",
  strokeWidth = 0,
  className = "",
  style,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={{ display: "block", flexShrink: 0, ...style }}
      aria-hidden="true"
    >
      <path
        d={SHAPE_PATHS[shape]}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    </svg>
  );
};

export interface ShapeContainerProps {
  shape: ExpressiveShapeName;
  size?: number;
  bg?: string;
  color?: string;
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export const ShapeContainer: React.FC<ShapeContainerProps> = ({
  shape,
  size = 72,
  bg = "var(--md-sys-color-primary-container)",
  color = "var(--md-sys-color-on-primary-container)",
  interactive = false,
  onClick,
  className = "",
  children,
}) => {
  return (
    <div
      onClick={onClick}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      className={`md-shape-container ${interactive ? "md-shape-container--interactive" : ""} ${className}`}
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color,
        cursor: interactive ? "pointer" : "default",
      }}
    >
      <ExpressiveShape
        shape={shape}
        size={size}
        fill={bg}
        style={{ position: "absolute", inset: 0 }}
      />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
      </div>
    </div>
  );
};
