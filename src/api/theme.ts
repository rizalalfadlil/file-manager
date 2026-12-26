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

export function applyDynamicSystemTheme(accentHex: string, isDark: boolean) {
  const root = document.documentElement;
  const [r, g, b] = hexToRgb(accentHex);
  const [h, s] = rgbToHsl(r, g, b);

  // Preserve muted system accents (e.g. sage/gray) while capping vivid ones
  const primarySat = Math.max(8, Math.min(85, s));
  const secondarySat = Math.max(4, Math.min(35, Math.round(primarySat * 0.55)));
  const neutralSat = Math.max(4, Math.min(16, Math.round(primarySat * 0.35)));
  const tertiaryHue = (h + 55) % 360;
  const tertiarySat = Math.max(8, Math.min(75, primarySat));

  root.style.setProperty("--settings-swatch-system-accent", accentHex);

  const tokens: Record<string, string> = isDark
    ? {
        "--md-sys-color-primary": hsl(h, primarySat, 78),
        "--md-sys-color-on-primary": hsl(h, primarySat, 20),
        "--md-sys-color-primary-container": hsl(h, primarySat, 30),
        "--md-sys-color-on-primary-container": hsl(h, primarySat, 90),

        "--md-sys-color-secondary": hsl(h, secondarySat, 78),
        "--md-sys-color-on-secondary": hsl(h, secondarySat, 22),
        "--md-sys-color-secondary-container": hsl(h, secondarySat, 30),
        "--md-sys-color-on-secondary-container": hsl(h, secondarySat, 90),

        "--md-sys-color-tertiary": hsl(tertiaryHue, tertiarySat, 78),
        "--md-sys-color-on-tertiary": hsl(tertiaryHue, tertiarySat, 20),
        "--md-sys-color-tertiary-container": hsl(tertiaryHue, tertiarySat, 30),
        "--md-sys-color-on-tertiary-container": hsl(tertiaryHue, tertiarySat, 90),

        "--md-sys-color-background": hsl(h, neutralSat, 8),
        "--md-sys-color-on-background": hsl(h, neutralSat, 90),
        "--md-sys-color-surface": hsl(h, neutralSat, 8),
        "--md-sys-color-on-surface": hsl(h, neutralSat, 90),
        "--md-sys-color-surface-variant": hsl(h, neutralSat + 4, 28),
        "--md-sys-color-on-surface-variant": hsl(h, neutralSat + 4, 78),

        "--md-sys-color-surface-container-lowest": hsl(h, neutralSat, 6),
        "--md-sys-color-surface-container-low": hsl(h, neutralSat, 11),
        "--md-sys-color-surface-container": hsl(h, neutralSat, 13),
        "--md-sys-color-surface-container-high": hsl(h, neutralSat, 17),
        "--md-sys-color-surface-container-highest": hsl(h, neutralSat, 22),

        "--md-sys-color-outline": hsl(h, neutralSat, 58),
        "--md-sys-color-outline-variant": hsl(h, neutralSat + 4, 28),
        "--md-sys-color-inverse-surface": hsl(h, neutralSat, 90),
        "--md-sys-color-inverse-on-surface": hsl(h, neutralSat, 20),
        "--md-sys-color-inverse-primary": hsl(h, primarySat, 40),

        "--md-sys-color-primary-fixed": hsl(h, primarySat, 90),
        "--md-sys-color-primary-fixed-dim": hsl(h, primarySat, 78),
        "--md-sys-color-on-primary-fixed": hsl(h, primarySat, 12),
        "--md-sys-color-tertiary-fixed": hsl(tertiaryHue, tertiarySat, 90),
        "--md-sys-color-on-tertiary-fixed": hsl(tertiaryHue, tertiarySat, 12),
      }
    : {
        "--md-sys-color-primary": hsl(h, primarySat, 40),
        "--md-sys-color-on-primary": "#ffffff",
        "--md-sys-color-primary-container": hsl(h, primarySat, 90),
        "--md-sys-color-on-primary-container": hsl(h, primarySat, 12),

        "--md-sys-color-secondary": hsl(h, secondarySat, 42),
        "--md-sys-color-on-secondary": "#ffffff",
        "--md-sys-color-secondary-container": hsl(h, secondarySat, 90),
        "--md-sys-color-on-secondary-container": hsl(h, secondarySat, 14),

        "--md-sys-color-tertiary": hsl(tertiaryHue, tertiarySat, 40),
        "--md-sys-color-on-tertiary": "#ffffff",
        "--md-sys-color-tertiary-container": hsl(tertiaryHue, tertiarySat, 90),
        "--md-sys-color-on-tertiary-container": hsl(tertiaryHue, tertiarySat, 12),

        "--md-sys-color-background": hsl(h, neutralSat, 98),
        "--md-sys-color-on-background": hsl(h, neutralSat, 11),
        "--md-sys-color-surface": hsl(h, neutralSat, 98),
        "--md-sys-color-on-surface": hsl(h, neutralSat, 11),
        "--md-sys-color-surface-variant": hsl(h, neutralSat + 4, 89),
        "--md-sys-color-on-surface-variant": hsl(h, neutralSat + 4, 30),

        "--md-sys-color-surface-container-lowest": "#ffffff",
        "--md-sys-color-surface-container-low": hsl(h, neutralSat, 96),
        "--md-sys-color-surface-container": hsl(h, neutralSat, 94),
        "--md-sys-color-surface-container-high": hsl(h, neutralSat, 91),
        "--md-sys-color-surface-container-highest": hsl(h, neutralSat, 88),

        "--md-sys-color-outline": hsl(h, neutralSat, 48),
        "--md-sys-color-outline-variant": hsl(h, neutralSat + 4, 78),
        "--md-sys-color-inverse-surface": hsl(h, neutralSat, 20),
        "--md-sys-color-inverse-on-surface": hsl(h, neutralSat, 95),
        "--md-sys-color-inverse-primary": hsl(h, primarySat, 78),

        "--md-sys-color-primary-fixed": hsl(h, primarySat, 90),
        "--md-sys-color-primary-fixed-dim": hsl(h, primarySat, 78),
        "--md-sys-color-on-primary-fixed": hsl(h, primarySat, 12),
        "--md-sys-color-tertiary-fixed": hsl(tertiaryHue, tertiarySat, 90),
        "--md-sys-color-on-tertiary-fixed": hsl(tertiaryHue, tertiarySat, 12),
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
