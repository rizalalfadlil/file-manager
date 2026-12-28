import React from "react";

export type ExpressiveShapeName =
  // Official Material 3 Expressive 35-shape set
  | "circle"
  | "square"
  | "slanted"
  | "arch"
  | "fan"
  | "arrow"
  | "semicircle"
  | "oval"
  | "pill"
  | "triangle"
  | "diamond"
  | "clamshell"
  | "pentagon"
  | "gem"
  | "very-sunny"
  | "sunny"
  | "cookie-4"
  | "cookie-6"
  | "cookie-7"
  | "cookie-9"
  | "cookie-12"
  | "ghost-ish"
  | "clover-4"
  | "clover-8"
  | "burst"
  | "soft-burst"
  | "boom"
  | "soft-boom"
  | "flower"
  | "puffy"
  | "puffy-diamond"
  | "pixel-circle"
  | "pixel-triangle"
  | "bun"
  | "heart"
  // Backwards-compatible aliases
  | "squircle"
  | "ghost";

export interface ShapeDefinition {
  name: ExpressiveShapeName;
  label: string;
  path: string;
}

/**
 * Generates a smooth sinusoidal "cookie" / sunny path in a 100x100 viewBox
 * by sampling polar harmonic points and fitting smooth cubic Bezier curves.
 */
function buildSineCookiePath(
  lobes: number,
  midR: number,
  amp: number,
  phaseDeg = -90,
  samplesPerLobe = 4
): string {
  const cx = 50;
  const cy = 50;
  const total = lobes * samplesPerLobe;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < total; i++) {
    const theta = ((i * 360) / total + phaseDeg) * (Math.PI / 180);
    const localAngle = (i * 2 * Math.PI) / samplesPerLobe;
    const r = midR + amp * Math.cos(localAngle);
    pts.push({
      x: cx + r * Math.cos(theta),
      y: cy + r * Math.sin(theta),
    });
  }

  let d = "";
  for (let i = 0; i < total; i++) {
    const p0 = pts[(i - 1 + total) % total];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % total];
    const p3 = pts[(i + 2) % total];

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
 * Generates a starburst / boom SVG path using quadratic Bezier corner rounding.
 */
function buildStarburstPath(
  points: number,
  outerR: number,
  innerR: number,
  phaseDeg = -90,
  roundness = 0.22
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

/**
 * Generates a daisy/flower path with rounded petals radiating from a central hub.
 */
function buildPetalFlowerPath(
  petals: number,
  outerR: number,
  innerR: number,
  tipSpread = 0.72,
  phaseDeg = -90
): string {
  const cx = 50;
  const cy = 50;
  const stepRad = (2 * Math.PI) / petals;
  const baseRad = (phaseDeg * Math.PI) / 180;
  let d = "";

  for (let i = 0; i < petals; i++) {
    const aMid = baseRad + i * stepRad;
    const aStart = aMid - stepRad * 0.5;
    const aEnd = aMid + stepRad * 0.5;

    const sx = cx + innerR * Math.cos(aStart);
    const sy = cy + innerR * Math.sin(aStart);
    const ex = cx + innerR * Math.cos(aEnd);
    const ey = cy + innerR * Math.sin(aEnd);

    const cp1x = cx + outerR * Math.cos(aMid - stepRad * 0.36 * tipSpread);
    const cp1y = cy + outerR * Math.sin(aMid - stepRad * 0.36 * tipSpread);
    const cp2x = cx + outerR * Math.cos(aMid + stepRad * 0.36 * tipSpread);
    const cp2y = cy + outerR * Math.sin(aMid + stepRad * 0.36 * tipSpread);

    if (i === 0) {
      d += `M ${sx.toFixed(2)} ${sy.toFixed(2)} `;
    }
    d += `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${ex.toFixed(2)} ${ey.toFixed(2)} `;
  }
  return d + "Z";
}

/**
 * Generates a rotated rounded-rectangle / stadium / ellipse path in a 100x100 viewBox.
 */
function buildRotatedStadiumPath(
  halfLen: number,
  halfThick: number,
  cornerR: number,
  angleDeg: number
): string {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rot = (x: number, y: number): [number, number] => [
    50 + x * cos - y * sin,
    50 + x * sin + y * cos,
  ];
  const r = Math.min(cornerR, halfLen, halfThick);

  const p1 = rot(-halfLen + r, -halfThick);
  const p2 = rot(halfLen - r, -halfThick);
  const p3 = rot(halfLen, -halfThick + r);
  const p4 = rot(halfLen, halfThick - r);
  const p5 = rot(halfLen - r, halfThick);
  const p6 = rot(-halfLen + r, halfThick);
  const p7 = rot(-halfLen, halfThick - r);
  const p8 = rot(-halfLen, -halfThick + r);

  const f = (p: [number, number]) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  return [
    `M ${f(p1)}`,
    `L ${f(p2)}`,
    `A ${r},${r} 0 0 1 ${f(p3)}`,
    `L ${f(p4)}`,
    `A ${r},${r} 0 0 1 ${f(p5)}`,
    `L ${f(p6)}`,
    `A ${r},${r} 0 0 1 ${f(p7)}`,
    `L ${f(p8)}`,
    `A ${r},${r} 0 0 1 ${f(p1)}`,
    "Z",
  ].join(" ");
}

/**
 * Generates a smooth plump clover path using overlapping circular arcs.
 */
function buildCloverPath(
  lobes: number,
  centerOffset: number,
  lobeR: number,
  phaseDeg: number
): string {
  const cx = 50;
  const cy = 50;
  const step = (2 * Math.PI) / lobes;
  const base = (phaseDeg * Math.PI) / 180;

  // Compute intersection points between adjacent circles
  const halfAngle = step / 2;
  const distToValley =
    centerOffset * Math.cos(halfAngle) +
    Math.sqrt(
      Math.max(
        0,
        lobeR * lobeR - Math.pow(centerOffset * Math.sin(halfAngle), 2)
      )
    );

  let d = "";
  for (let i = 0; i < lobes; i++) {
    const aPrev = base + (i - 0.5) * step;
    const aNext = base + (i + 0.5) * step;
    const x1 = cx + distToValley * Math.cos(aPrev);
    const y1 = cy + distToValley * Math.sin(aPrev);
    const x2 = cx + distToValley * Math.cos(aNext);
    const y2 = cy + distToValley * Math.sin(aNext);

    if (i === 0) {
      d += `M ${x1.toFixed(2)} ${y1.toFixed(2)} `;
    }
    d += `A ${lobeR.toFixed(2)} ${lobeR.toFixed(2)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} `;
  }
  return d + "Z";
}

/**
 * Generates a horizontal puffy cloud-like oval path.
 */
function buildPuffyOvalPath(): string {
  const lobes = 12;
  const rx = 38;
  const ry = 27;
  const lobeR = 11.5;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < lobes; i++) {
    const a = (i * 2 * Math.PI) / lobes;
    pts.push({
      x: 50 + rx * Math.cos(a),
      y: 50 + ry * Math.sin(a),
    });
  }

  let d = "";
  for (let i = 0; i < lobes; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % lobes];
    const mx = (curr.x + next.x) / 2;
    const my = (curr.y + next.y) / 2;
    const aMid = ((i + 0.5) * 2 * Math.PI) / lobes;
    const ix = 50 + (rx - 3.5) * Math.cos(aMid);
    const iy = 50 + (ry - 3.5) * Math.sin(aMid);

    if (i === 0) {
      const prev = pts[lobes - 1];
      const pmx = (prev.x + curr.x) / 2;
      const pmy = (prev.y + curr.y) / 2;
      d += `M ${pmx.toFixed(2)} ${pmy.toFixed(2)} `;
    }
    d += `Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)} `;
    // keep curve continuous
    void ix;
    void iy;
    void lobeR;
  }
  return d + "Z";
}

const SQUARE_PATH =
  "M 24,6 L 76,6 C 88,6 94,12 94,24 L 94,76 C 94,88 88,94 76,94 L 24,94 C 12,94 6,88 6,76 L 6,24 C 6,12 12,6 24,6 Z";

const GHOST_ISH_PATH =
  "M 50,8 C 75,8 90,23 90,48 L 90,77 C 90,88 80,92 70,88 C 61,84 56,84 50,84 C 44,84 39,84 30,88 C 20,92 10,88 10,77 L 10,48 C 10,23 25,8 50,8 Z";

export const SHAPE_PATHS: Record<ExpressiveShapeName, string> = {
  // Row 1
  circle: "M 50,4 A 46,46 0 1,1 49.99,4 Z",
  square: SQUARE_PATH,
  slanted:
    "M 28,10 L 82,10 C 92,10 97,17 94,27 L 82,79 C 80,86 74,90 66,90 L 18,90 C 8,90 3,83 6,73 L 18,21 C 20,14 24,10 28,10 Z",
  arch:
    "M 50,6 C 75,6 92,23 92,48 L 92,80 C 92,89 86,94 77,94 L 23,94 C 14,94 8,89 8,80 L 8,48 C 8,23 25,6 50,6 Z",
  fan:
    "M 20,8 C 60,8 92,40 92,80 C 92,89 86,94 77,94 L 20,94 C 12,94 8,90 8,82 L 8,20 C 8,12 12,8 20,8 Z",
  arrow:
    "M 42,13 C 46,7 54,7 58,13 L 88,68 C 92,76 86,85 77,82 L 56,75 C 52,74 48,74 44,75 L 23,82 C 14,85 8,76 12,68 Z",
  semicircle:
    "M 6,66 A 44,44 0 0,1 94,66 L 94,72 C 94,77 90,80 84,80 L 16,80 C 10,80 6,77 6,72 Z",

  // Row 2
  oval: buildRotatedStadiumPath(46, 30, 30, -45),
  pill: buildRotatedStadiumPath(45, 36, 36, -45),
  triangle:
    "M 42,13 C 46,7 54,7 58,13 L 90,74 C 94,81 89,89 81,89 L 19,89 C 11,89 6,81 10,74 Z",
  diamond:
    "M 50,5 C 54,5 58,8 62,13 L 85,43 C 89,47 89,53 85,57 L 62,87 C 58,92 54,95 50,95 C 46,95 42,92 38,87 L 15,57 C 11,53 11,47 15,43 L 38,13 C 42,8 46,5 50,5 Z",
  clamshell:
    "M 30,17 L 70,17 C 76,17 80,20 83,25 L 93,43 C 96,47 96,53 93,57 L 83,75 C 80,80 76,83 70,83 L 30,83 C 24,83 20,80 17,75 L 7,57 C 4,53 4,47 7,43 L 17,25 C 20,20 24,17 30,17 Z",
  pentagon:
    "M 43,9 C 47,6 53,6 57,9 L 88,33 C 93,37 95,43 93,49 L 81,84 C 79,90 74,93 67,93 L 33,93 C 26,93 21,90 19,84 L 7,49 C 5,43 7,37 12,33 Z",
  // Gem: taller hexagon with smaller, steeper top-left/top-right shoulders
  gem:
    "M 50,6 C 54,6 57,8 61,11 L 78,24 C 83,28 86,33 86,40 L 86,66 C 86,73 83,78 78,81 L 57,92 C 53,94 47,94 43,92 L 22,81 C 17,78 14,73 14,66 L 14,40 C 14,33 17,28 22,24 L 39,11 C 43,8 46,6 50,6 Z",

  // Row 3
  "very-sunny": buildSineCookiePath(8, 40.5, 6.2, -90),
  sunny: buildSineCookiePath(8, 42.5, 4.2, -90),
  "cookie-4": buildSineCookiePath(4, 41, 5.2, -45, 6),
  "cookie-6": buildSineCookiePath(6, 42, 4.2, -90, 5),
  "cookie-7": buildSineCookiePath(7, 42.5, 3.8, -90, 4),
  "cookie-9": buildSineCookiePath(9, 43, 3.4, -90, 4),
  "cookie-12": buildSineCookiePath(12, 43.5, 2.8, -90, 4),

  // Row 4
  "ghost-ish": GHOST_ISH_PATH,
  "clover-4": buildCloverPath(4, 21, 27, -45),
  "clover-8": buildCloverPath(8, 28, 19, -90),
  burst: buildStarburstPath(12, 48, 31, -90, 0.14),
  "soft-burst": buildStarburstPath(10, 47, 33, -90, 0.34),
  boom: buildStarburstPath(15, 49, 19, -90, 0.08),
  "soft-boom": buildPetalFlowerPath(16, 49, 24, 0.62, -90),

  // Row 5
  flower: buildPetalFlowerPath(8, 48, 25, 0.78, -90),
  puffy: buildPuffyOvalPath(),
  "puffy-diamond":
    "M 50,5 C 58,5 64,12 65,20 C 66,28 72,34 80,35 C 88,36 95,42 95,50 C 95,58 88,64 80,65 C 72,66 66,72 65,80 C 64,88 58,95 50,95 C 42,95 36,88 35,80 C 34,72 28,66 20,65 C 12,64 5,58 5,50 C 5,42 12,36 20,35 C 28,34 34,28 35,20 C 36,12 42,5 50,5 Z",
  "pixel-circle":
    "M 34,6 H 66 V 14 H 78 V 22 H 86 V 34 H 94 V 66 H 86 V 78 H 78 V 86 H 66 V 94 H 34 V 86 H 22 V 78 H 14 V 66 H 6 V 34 H 14 V 22 H 22 V 14 H 34 Z",
  // Right-pointing stepped pixel triangle
  "pixel-triangle":
    "M 14,6 H 28 V 18 H 44 V 30 H 60 V 42 H 76 V 46 H 90 V 54 H 76 V 58 H 60 V 70 H 44 V 82 H 28 V 94 H 14 Z",
  // Two stacked horizontal buns
  bun:
    "M 32,8 L 68,8 C 82,8 90,16 90,29 C 90,40 83,47 74,50 C 83,53 90,60 90,71 C 90,84 82,92 68,92 L 32,92 C 18,92 10,84 10,71 C 10,60 17,53 26,50 C 17,47 10,40 10,29 C 10,16 18,8 32,8 Z",
  heart:
    "M 50,89 C 47,89 44,87 41,84 L 16,60 C 5,49 5,31 16,20 C 26,10 41,11 50,22 C 59,11 74,10 84,20 C 95,31 95,49 84,60 L 59,84 C 56,87 53,89 50,89 Z",

  // Aliases
  squircle: SQUARE_PATH,
  ghost: GHOST_ISH_PATH,
};

export const EXPRESSIVE_SHAPES: ShapeDefinition[] = [
  { name: "circle", label: "Circle", path: SHAPE_PATHS.circle },
  { name: "square", label: "Square", path: SHAPE_PATHS.square },
  { name: "slanted", label: "Slanted", path: SHAPE_PATHS.slanted },
  { name: "arch", label: "Arch", path: SHAPE_PATHS.arch },
  { name: "fan", label: "Fan", path: SHAPE_PATHS.fan },
  { name: "arrow", label: "Arrow", path: SHAPE_PATHS.arrow },
  { name: "semicircle", label: "Semicircle", path: SHAPE_PATHS.semicircle },
  { name: "oval", label: "Oval", path: SHAPE_PATHS.oval },
  { name: "pill", label: "Pill", path: SHAPE_PATHS.pill },
  { name: "triangle", label: "Triangle", path: SHAPE_PATHS.triangle },
  { name: "diamond", label: "Diamond", path: SHAPE_PATHS.diamond },
  { name: "clamshell", label: "Clamshell", path: SHAPE_PATHS.clamshell },
  { name: "pentagon", label: "Pentagon", path: SHAPE_PATHS.pentagon },
  { name: "gem", label: "Gem", path: SHAPE_PATHS.gem },
  { name: "very-sunny", label: "Very Sunny", path: SHAPE_PATHS["very-sunny"] },
  { name: "sunny", label: "Sunny", path: SHAPE_PATHS.sunny },
  { name: "cookie-4", label: "4-Sided Cookie", path: SHAPE_PATHS["cookie-4"] },
  { name: "cookie-6", label: "6-Sided Cookie", path: SHAPE_PATHS["cookie-6"] },
  { name: "cookie-7", label: "7-Sided Cookie", path: SHAPE_PATHS["cookie-7"] },
  { name: "cookie-9", label: "9-Sided Cookie", path: SHAPE_PATHS["cookie-9"] },
  { name: "cookie-12", label: "12-Sided Cookie", path: SHAPE_PATHS["cookie-12"] },
  { name: "ghost-ish", label: "Ghost-ish", path: SHAPE_PATHS["ghost-ish"] },
  { name: "clover-4", label: "4-Leaf Clover", path: SHAPE_PATHS["clover-4"] },
  { name: "clover-8", label: "8-Leaf Clover", path: SHAPE_PATHS["clover-8"] },
  { name: "burst", label: "Burst", path: SHAPE_PATHS.burst },
  { name: "soft-burst", label: "Soft Burst", path: SHAPE_PATHS["soft-burst"] },
  { name: "boom", label: "Boom", path: SHAPE_PATHS.boom },
  { name: "soft-boom", label: "Soft Boom", path: SHAPE_PATHS["soft-boom"] },
  { name: "flower", label: "Flower", path: SHAPE_PATHS.flower },
  { name: "puffy", label: "Puffy", path: SHAPE_PATHS.puffy },
  { name: "puffy-diamond", label: "Puffy Diamond", path: SHAPE_PATHS["puffy-diamond"] },
  { name: "pixel-circle", label: "Pixel Circle", path: SHAPE_PATHS["pixel-circle"] },
  { name: "pixel-triangle", label: "Pixel Triangle", path: SHAPE_PATHS["pixel-triangle"] },
  { name: "bun", label: "Bun", path: SHAPE_PATHS.bun },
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
