export type SchemeVariant =
  | "tonal-spot"
  | "expressive"
  | "fruit-salad"
  | "rainbow"
  | "vibrant"
  | "neutral"
  | "monochrome"
  | "fidelity";

export const SCHEME_VARIANTS: { value: SchemeVariant; label: string }[] = [
  { value: "tonal-spot", label: "Tonal Spot" },
  { value: "expressive", label: "Expressive" },
  { value: "fruit-salad", label: "Fruit Salad" },
  { value: "rainbow", label: "Rainbow" },
  { value: "vibrant", label: "Vibrant" },
  { value: "neutral", label: "Neutral" },
  { value: "monochrome", label: "Monochrome" },
  { value: "fidelity", label: "Fidelity" },
];

export const PALETTE_SEEDS: Record<string, string> = {
  berry: "#6750a4",
  sage: "#2d6a4f",
  amber: "#9a4522",
  ocean: "#0061a4",
  crimson: "#b3261e",
  teal: "#006a6a",
  indigo: "#3f51b5",
  rose: "#984061",
};

const DYNAMIC_COLOR_VARS = [
  "--md-sys-color-primary",
  "--md-sys-color-on-primary",
  "--md-sys-color-primary-container",
  "--md-sys-color-on-primary-container",
  "--md-sys-color-secondary",
  "--md-sys-color-on-secondary",
  "--md-sys-color-secondary-container",
  "--md-sys-color-on-secondary-container",
  "--md-sys-color-tertiary",
  "--md-sys-color-on-tertiary",
  "--md-sys-color-tertiary-container",
  "--md-sys-color-on-tertiary-container",
  "--md-sys-color-background",
  "--md-sys-color-on-background",
  "--md-sys-color-surface",
  "--md-sys-color-on-surface",
  "--md-sys-color-surface-variant",
  "--md-sys-color-on-surface-variant",
  "--md-sys-color-surface-container-lowest",
  "--md-sys-color-surface-container-low",
  "--md-sys-color-surface-container",
  "--md-sys-color-surface-container-high",
  "--md-sys-color-surface-container-highest",
  "--md-sys-color-outline",
  "--md-sys-color-outline-variant",
  "--md-sys-color-inverse-surface",
  "--md-sys-color-inverse-on-surface",
  "--md-sys-color-inverse-primary",
  "--md-sys-color-primary-fixed",
  "--md-sys-color-primary-fixed-dim",
  "--md-sys-color-on-primary-fixed",
  "--md-sys-color-tertiary-fixed",
  "--md-sys-color-on-tertiary-fixed",
] as const;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 120, 212];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function hsl(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s));
  const lig = Math.max(0, Math.min(100, l));
  return `hsl(${hue} ${sat}% ${lig}%)`;
}

interface SchemeChannels {
  pHue: number;
  pSat: number;
  sHue: number;
  sSat: number;
  tHue: number;
  tSat: number;
  nHue: number;
  nSat: number;
}

function computeSchemeChannels(
  h: number,
  s: number,
  variant: SchemeVariant
): SchemeChannels {
  const baseSat = Math.max(12, Math.min(88, s));

  switch (variant) {
    case "monochrome":
      return {
        pHue: h,
        pSat: 0,
        sHue: h,
        sSat: 0,
        tHue: h,
        tSat: 0,
        nHue: h,
        nSat: 0,
      };
    case "neutral":
      return {
        pHue: h,
        pSat: 18,
        sHue: h,
        sSat: 12,
        tHue: (h + 45) % 360,
        tSat: 20,
        nHue: h,
        nSat: 4,
      };
    case "expressive":
      return {
        pHue: (h + 240) % 360,
        pSat: Math.max(58, Math.min(88, baseSat + 10)),
        sHue: (h + 20) % 360,
        sSat: 44,
        tHue: (h + 120) % 360,
        tSat: 68,
        nHue: (h + 15) % 360,
        nSat: 12,
      };
    case "fruit-salad":
      return {
        pHue: (h + 310) % 360,
        pSat: Math.max(60, baseSat),
        sHue: (h + 310) % 360,
        sSat: 48,
        tHue: (h + 50) % 360,
        tSat: 72,
        nHue: (h + 10) % 360,
        nSat: 10,
      };
    case "rainbow":
      return {
        pHue: h,
        pSat: Math.max(64, baseSat),
        sHue: (h + 60) % 360,
        sSat: 48,
        tHue: (h + 180) % 360,
        tSat: 66,
        nHue: h,
        nSat: 0,
      };
    case "vibrant":
      return {
        pHue: h,
        pSat: Math.min(94, Math.max(72, baseSat + 14)),
        sHue: (h + 18) % 360,
        sSat: 52,
        tHue: (h + 55) % 360,
        tSat: 78,
        nHue: h,
        nSat: 14,
      };
    case "fidelity":
      return {
        pHue: h,
        pSat: Math.max(24, Math.min(92, s)),
        sHue: h,
        sSat: Math.max(12, Math.round(s * 0.55)),
        tHue: (h + 28) % 360,
        tSat: Math.max(22, Math.min(82, s)),
        nHue: h,
        nSat: Math.min(10, Math.round(s * 0.2)),
      };
    case "tonal-spot":
    default:
      return {
        pHue: h,
        pSat: Math.max(8, Math.min(85, s)),
        sHue: h,
        sSat: Math.max(4, Math.min(35, Math.round(baseSat * 0.55))),
        tHue: (h + 55) % 360,
        tSat: Math.max(8, Math.min(75, baseSat)),
        nHue: h,
        nSat: Math.max(4, Math.min(16, Math.round(baseSat * 0.35))),
      };
  }
}

export function getSchemePreviewColors(
  seedHex: string,
  isDark: boolean,
  variant: SchemeVariant
): { primary: string; secondary: string; tertiary: string; surface: string } {
  const [r, g, b] = hexToRgb(seedHex);
  const [h, s] = rgbToHsl(r, g, b);
  const ch = computeSchemeChannels(h, s, variant);

  return {
    primary: hsl(ch.pHue, ch.pSat, isDark ? 76 : 42),
    secondary: hsl(ch.sHue, ch.sSat, isDark ? 72 : 52),
    tertiary: hsl(ch.tHue, ch.tSat, isDark ? 76 : 46),
    surface: hsl(ch.nHue, ch.nSat, isDark ? 16 : 92),
  };
}

export function applyDynamicSystemTheme(
  accentHex: string,
  isDark: boolean,
  variant: SchemeVariant = "tonal-spot"
) {
  const root = document.documentElement;
  const [r, g, b] = hexToRgb(accentHex);
  const [h, s] = rgbToHsl(r, g, b);
  const ch = computeSchemeChannels(h, s, variant);

  root.style.setProperty("--settings-swatch-system-accent", accentHex);

  const tokens: Record<string, string> = isDark
    ? {
        "--md-sys-color-primary": hsl(ch.pHue, ch.pSat, 78),
        "--md-sys-color-on-primary": hsl(ch.pHue, ch.pSat, 20),
        "--md-sys-color-primary-container": hsl(ch.pHue, ch.pSat, 30),
        "--md-sys-color-on-primary-container": hsl(ch.pHue, ch.pSat, 90),

        "--md-sys-color-secondary": hsl(ch.sHue, ch.sSat, 78),
        "--md-sys-color-on-secondary": hsl(ch.sHue, ch.sSat, 22),
        "--md-sys-color-secondary-container": hsl(ch.sHue, ch.sSat, 30),
        "--md-sys-color-on-secondary-container": hsl(ch.sHue, ch.sSat, 90),

        "--md-sys-color-tertiary": hsl(ch.tHue, ch.tSat, 78),
        "--md-sys-color-on-tertiary": hsl(ch.tHue, ch.tSat, 20),
        "--md-sys-color-tertiary-container": hsl(ch.tHue, ch.tSat, 30),
        "--md-sys-color-on-tertiary-container": hsl(ch.tHue, ch.tSat, 90),

        "--md-sys-color-background": hsl(ch.nHue, ch.nSat, 8),
        "--md-sys-color-on-background": hsl(ch.nHue, ch.nSat, 90),
        "--md-sys-color-surface": hsl(ch.nHue, ch.nSat, 8),
        "--md-sys-color-on-surface": hsl(ch.nHue, ch.nSat, 90),
        "--md-sys-color-surface-variant": hsl(ch.nHue, ch.nSat + 4, 28),
        "--md-sys-color-on-surface-variant": hsl(ch.nHue, ch.nSat + 4, 78),

        "--md-sys-color-surface-container-lowest": hsl(ch.nHue, ch.nSat, 6),
        "--md-sys-color-surface-container-low": hsl(ch.nHue, ch.nSat, 11),
        "--md-sys-color-surface-container": hsl(ch.nHue, ch.nSat, 13),
        "--md-sys-color-surface-container-high": hsl(ch.nHue, ch.nSat, 17),
        "--md-sys-color-surface-container-highest": hsl(ch.nHue, ch.nSat, 22),

        "--md-sys-color-outline": hsl(ch.nHue, ch.nSat, 58),
        "--md-sys-color-outline-variant": hsl(ch.nHue, ch.nSat + 4, 28),
        "--md-sys-color-inverse-surface": hsl(ch.nHue, ch.nSat, 90),
        "--md-sys-color-inverse-on-surface": hsl(ch.nHue, ch.nSat, 20),
        "--md-sys-color-inverse-primary": hsl(ch.pHue, ch.pSat, 40),

        "--md-sys-color-primary-fixed": hsl(ch.pHue, ch.pSat, 90),
        "--md-sys-color-primary-fixed-dim": hsl(ch.pHue, ch.pSat, 78),
        "--md-sys-color-on-primary-fixed": hsl(ch.pHue, ch.pSat, 12),
        "--md-sys-color-tertiary-fixed": hsl(ch.tHue, ch.tSat, 90),
        "--md-sys-color-on-tertiary-fixed": hsl(ch.tHue, ch.tSat, 12),
      }
    : {
        "--md-sys-color-primary": hsl(ch.pHue, ch.pSat, 40),
        "--md-sys-color-on-primary": "#ffffff",
        "--md-sys-color-primary-container": hsl(ch.pHue, ch.pSat, 90),
        "--md-sys-color-on-primary-container": hsl(ch.pHue, ch.pSat, 12),

        "--md-sys-color-secondary": hsl(ch.sHue, ch.sSat, 42),
        "--md-sys-color-on-secondary": "#ffffff",
        "--md-sys-color-secondary-container": hsl(ch.sHue, ch.sSat, 90),
        "--md-sys-color-on-secondary-container": hsl(ch.sHue, ch.sSat, 14),

        "--md-sys-color-tertiary": hsl(ch.tHue, ch.tSat, 40),
        "--md-sys-color-on-tertiary": "#ffffff",
        "--md-sys-color-tertiary-container": hsl(ch.tHue, ch.tSat, 90),
        "--md-sys-color-on-tertiary-container": hsl(ch.tHue, ch.tSat, 12),

        "--md-sys-color-background": hsl(ch.nHue, ch.nSat, 98),
        "--md-sys-color-on-background": hsl(ch.nHue, ch.nSat, 11),
        "--md-sys-color-surface": hsl(ch.nHue, ch.nSat, 98),
        "--md-sys-color-on-surface": hsl(ch.nHue, ch.nSat, 11),
        "--md-sys-color-surface-variant": hsl(ch.nHue, ch.nSat + 4, 89),
        "--md-sys-color-on-surface-variant": hsl(ch.nHue, ch.nSat + 4, 30),

        "--md-sys-color-surface-container-lowest": "#ffffff",
        "--md-sys-color-surface-container-low": hsl(ch.nHue, ch.nSat, 96),
        "--md-sys-color-surface-container": hsl(ch.nHue, ch.nSat, 94),
        "--md-sys-color-surface-container-high": hsl(ch.nHue, ch.nSat, 91),
        "--md-sys-color-surface-container-highest": hsl(ch.nHue, ch.nSat, 88),

        "--md-sys-color-outline": hsl(ch.nHue, ch.nSat, 48),
        "--md-sys-color-outline-variant": hsl(ch.nHue, ch.nSat + 4, 78),
        "--md-sys-color-inverse-surface": hsl(ch.nHue, ch.nSat, 20),
        "--md-sys-color-inverse-on-surface": hsl(ch.nHue, ch.nSat, 95),
        "--md-sys-color-inverse-primary": hsl(ch.pHue, ch.pSat, 78),

        "--md-sys-color-primary-fixed": hsl(ch.pHue, ch.pSat, 90),
        "--md-sys-color-primary-fixed-dim": hsl(ch.pHue, ch.pSat, 78),
        "--md-sys-color-on-primary-fixed": hsl(ch.pHue, ch.pSat, 12),
        "--md-sys-color-tertiary-fixed": hsl(ch.tHue, ch.tSat, 90),
        "--md-sys-color-on-tertiary-fixed": hsl(ch.tHue, ch.tSat, 12),
      };

  for (const [key, val] of Object.entries(tokens)) {
    root.style.setProperty(key, val);
  }
}

export function clearDynamicTheme() {
  const root = document.documentElement;
  for (const key of DYNAMIC_COLOR_VARS) {
    root.style.removeProperty(key);
  }
}
