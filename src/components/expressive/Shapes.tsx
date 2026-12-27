import React from "react";

export type ExpressiveShapeName =
  // Existing shapes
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
  | "bun"
  // Added shapes from Material 3 Expressive 35-shape set
  | "circle"
  | "square"
  | "triangle"
  | "arrow"
  | "diamond"
  | "clamshell"
  | "pentagon"
  | "very-sunny"
  | "sunny"
  | "cookie-7"
  | "clover-4"
  | "clover-8"
  | "burst"
  | "boom"
  | "soft-boom"
  | "puffy"
  | "puffy-diamond"
  | "pixel-circle"
  | "pixel-triangle"
  | "semicircle"
  | "oval"
  | "pill"
  | "heart";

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

/**
 * Generates a sharp-to-soft starburst / boom SVG path using quadratic Bezier rounding.
 */
function buildStarburstPath(
  points: number,
  outerR: number,
  innerR: number,
  phaseDeg = -90,
  roundness = 0.25
): string {
  const cx = 50;
  const cy = 50;
  const steps = points * 2;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < steps; i++) {
    const angle = ((i * 360) / steps + phaseDeg) * (Math.PI / 180);
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push({
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    });
  }

  let d = "";
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const startX = curr.x + (prev.x - curr.x) * roundness;
    const startY = curr.y + (prev.y - curr.y) * roundness;
    const endX = curr.x + (next.x - curr.x) * roundness;
    const endY = curr.y + (next.y - curr.y) * roundness;

    if (i === 0) {
      d += `M ${startX.toFixed(2)} ${startY.toFixed(2)} `;
    } else {
      d += `L ${startX.toFixed(2)} ${startY.toFixed(2)} `;
    }
    d += `Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)} `;
  }
  return d + "Z";
}

export const SHAPE_PATHS: Record<ExpressiveShapeName, string> = {
  // --- Existing shapes ---
  squircle:
    "M 50,4 C 82,4 96,18 96,50 C 96,82 82,96 50,96 C 18,96 4,82 4,50 C 4,18 18,4 50,4 Z",
  "cookie-4": buildScallopPath(4, 46, 33, -45),
  "cookie-6": buildScallopPath(6, 46, 36, -90),
  "cookie-9": buildScallopPath(9, 46, 38.5, -90),
  "cookie-12": buildScallopPath(12, 46, 40, -90),
  ghost:
    "M 50,6 C 75,6 90,22 90,48 L 90,78 C 90,88 81,93 74,88 C 69,84 65,84 60,89 C 54,95 46,95 40,89 C 35,84 31,84 26,88 C 19,93 10,88 10,78 L 10,48 C 10,22 25,6 50,6 Z",
  "soft-burst": buildScallopPath(8, 47, 31, -90),
  flower: buildScallopPath(5, 46, 31, -90),
  arch:
    "M 50,6 C 76,6 92,24 92,50 L 92,80 C 92,89 85,94 76,94 L 24,94 C 15,94 8,89 8,80 L 8,50 C 8,24 24,6 50,6 Z",
  slanted:
    "M 28,12 L 82,12 C 92,12 97,20 93,30 L 78,78 C 75,85 69,88 62,88 L 18,88 C 8,88 3,80 7,70 L 22,22 C 25,15 31,12 28,12 Z",
  gem:
    "M 50,5 C 58,5 64,9 72,17 L 83,28 C 91,36 95,42 95,50 C 95,58 91,64 83,72 L 72,83 C 64,91 58,95 50,95 C 42,95 36,91 28,83 L 17,72 C 9,64 5,58 5,50 C 5,42 9,36 17,28 L 28,17 C 36,9 42,5 50,5 Z",
  bun:
    "M 28,10 C 38,10 44,16 50,16 C 56,16 62,10 72,10 C 86,10 94,24 94,50 C 94,76 86,90 72,90 C 62,90 56,84 50,84 C 44,84 38,90 28,90 C 14,90 6,76 6,50 C 6,24 14,10 28,10 Z",

  // --- Added Material 3 Expressive shapes ---
  circle:
    "M 50,4 A 46,46 0 1,1 49.99,4 Z",
  square:
    "M 28,6 L 72,6 C 85,6 94,15 94,28 L 94,72 C 94,85 85,94 72,94 L 28,94 C 15,94 6,85 6,72 L 6,28 C 6,15 15,6 28,6 Z",
  triangle:
    "M 41,14 C 45,7 55,7 59,14 L 91,72 C 95,79 90,88 82,88 L 18,88 C 10,88 5,79 9,72 Z",
  arrow:
    "M 43,12 C 47,6 53,6 57,12 L 88,68 C 92,75 86,83 78,80 L 54,71 C 51.5,70 48.5,70 46,71 L 22,80 C 14,83 8,75 12,68 Z",
  diamond:
    "M 50,4 C 55,4 60,7 64,12 L 90,42 C 94,47 94,53 90,58 L 64,88 C 60,93 55,96 50,96 C 45,96 40,93 36,88 L 10,58 C 6,53 6,47 10,42 L 36,12 C 40,7 45,4 50,4 Z",
  clamshell:
    "M 50,14 C 76,14 95,30 95,50 C 95,70 76,86 50,86 C 24,86 5,70 5,50 C 5,30 24,14 50,14 Z",
  pentagon:
    "M 42,9 C 47,5 53,5 58,9 L 89,33 C 94,37 96,43 94,49 L 82,84 C 80,90 74,94 68,94 L 32,94 C 26,94 20,90 18,84 L 6,49 C 4,43 6,37 11,33 Z",
  "very-sunny": buildScallopPath(8, 46, 36, -90),
  sunny: buildScallopPath(8, 46, 38.5, -90),
  "cookie-7": buildScallopPath(7, 46, 37, -90),
  "clover-4": buildScallopPath(4, 46, 26, -45),
  "clover-8": buildScallopPath(8, 46, 34, -90),
  burst: buildStarburstPath(12, 48, 34, -90, 0.2),
  boom: buildStarburstPath(14, 48, 28, -90, 0.16),
  "soft-boom": buildScallopPath(10, 47, 30, -90),
  puffy:
    "M 32,12 C 41,12 45,20 50,20 C 55,20 59,12 68,12 C 81,12 89,20 89,32 C 89,41 81,45 81,50 C 81,55 89,59 89,68 C 89,80 81,88 68,88 C 59,88 55,80 50,80 C 45,80 41,88 32,88 C 19,88 11,80 11,68 C 11,59 19,55 19,50 C 19,45 11,41 11,32 C 11,20 19,12 32,12 Z",
  "puffy-diamond":
    "M 50,4 C 60,4 66,11 68,20 C 70,29 71,30 80,32 C 89,34 96,40 96,50 C 96,60 89,66 80,68 C 71,70 70,71 68,80 C 66,89 60,96 50,96 C 40,96 34,89 32,80 C 30,71 29,70 20,68 C 11,66 4,60 4,50 C 4,40 11,34 20,32 C 29,30 30,29 32,20 C 34,11 40,4 50,4 Z",
  "pixel-circle":
    "M 34,6 H 66 V 14 H 78 V 22 H 86 V 34 H 94 V 66 H 86 V 78 H 78 V 86 H 66 V 94 H 34 V 86 H 22 V 78 H 14 V 66 H 6 V 34 H 14 V 22 H 22 V 14 H 34 Z",
  "pixel-triangle":
    "M 42,10 H 58 V 26 H 70 V 42 H 82 V 58 H 92 V 74 H 96 V 88 H 4 V 74 H 8 V 58 H 18 V 42 H 30 V 26 H 42 Z",
  semicircle:
    "M 6,66 A 44,44 0 0,1 94,66 C 94,74 88,78 80,78 L 20,78 C 12,78 6,74 6,66 Z",
  oval:
    "M 50,22 C 78,22 96,34 96,50 C 96,66 78,78 50,78 C 22,78 4,66 4,50 C 4,34 22,22 50,22 Z",
  pill:
    "M 34,26 L 66,26 C 82,26 94,37 94,50 C 94,63 82,74 66,74 L 34,74 C 18,74 6,63 6,50 C 6,37 18,26 34,26 Z",
  heart:
    "M 50,89 C 47,89 44,87 41,84 L 16,60 C 5,49 5,31 16,20 C 26,10 41,11 50,22 C 59,11 74,10 84,20 C 95,31 95,49 84,60 L 59,84 C 56,87 53,89 50,89 Z",
};

export const EXPRESSIVE_SHAPES: ShapeDefinition[] = [
  { name: "circle", label: "Circle", path: SHAPE_PATHS.circle },
  { name: "square", label: "Square", path: SHAPE_PATHS.square },
  { name: "squircle", label: "Squircle", path: SHAPE_PATHS.squircle },
  { name: "slanted", label: "Slanted", path: SHAPE_PATHS.slanted },
  { name: "arch", label: "Arch", path: SHAPE_PATHS.arch },
  { name: "semicircle", label: "Semicircle", path: SHAPE_PATHS.semicircle },
  { name: "oval", label: "Oval", path: SHAPE_PATHS.oval },
  { name: "pill", label: "Pill", path: SHAPE_PATHS.pill },
  { name: "triangle", label: "Triangle", path: SHAPE_PATHS.triangle },
  { name: "arrow", label: "Arrow", path: SHAPE_PATHS.arrow },
  { name: "diamond", label: "Diamond", path: SHAPE_PATHS.diamond },
  { name: "clamshell", label: "Clamshell", path: SHAPE_PATHS.clamshell },
  { name: "pentagon", label: "Pentagon", path: SHAPE_PATHS.pentagon },
  { name: "gem", label: "Gem", path: SHAPE_PATHS.gem },
  { name: "sunny", label: "Sunny", path: SHAPE_PATHS.sunny },
  { name: "very-sunny", label: "Very Sunny", path: SHAPE_PATHS["very-sunny"] },
  { name: "cookie-4", label: "Cookie 4", path: SHAPE_PATHS["cookie-4"] },
  { name: "cookie-6", label: "Cookie 6", path: SHAPE_PATHS["cookie-6"] },
  { name: "cookie-7", label: "Cookie 7", path: SHAPE_PATHS["cookie-7"] },
  { name: "cookie-9", label: "Cookie 9", path: SHAPE_PATHS["cookie-9"] },
  { name: "cookie-12", label: "Cookie 12", path: SHAPE_PATHS["cookie-12"] },
  { name: "clover-4", label: "4-Leaf Clover", path: SHAPE_PATHS["clover-4"] },
  { name: "clover-8", label: "8-Leaf Clover", path: SHAPE_PATHS["clover-8"] },
  { name: "burst", label: "Burst", path: SHAPE_PATHS.burst },
  { name: "soft-burst", label: "Soft Burst", path: SHAPE_PATHS["soft-burst"] },
  { name: "boom", label: "Boom", path: SHAPE_PATHS.boom },
  { name: "soft-boom", label: "Soft Boom", path: SHAPE_PATHS["soft-boom"] },
  { name: "flower", label: "Flower", path: SHAPE_PATHS.flower },
  { name: "puffy", label: "Puffy", path: SHAPE_PATHS.puffy },
  { name: "puffy-diamond", label: "Puffy Diamond", path: SHAPE_PATHS["puffy-diamond"] },
  { name: "ghost", label: "Ghost", path: SHAPE_PATHS.ghost },
  { name: "bun", label: "Bun", path: SHAPE_PATHS.bun },
  { name: "pixel-circle", label: "Pixel Circle", path: SHAPE_PATHS["pixel-circle"] },
  { name: "pixel-triangle", label: "Pixel Triangle", path: SHAPE_PATHS["pixel-triangle"] },
  { name: "heart", label: "Heart", path: SHAPE_PATHS.heart },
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