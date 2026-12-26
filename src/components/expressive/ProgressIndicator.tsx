import React, { useEffect, useRef, useState } from "react";
import { usePreferences } from "../../api/preferences";

export type ProgressVariant = "flat" | "wavy";

export interface LinearProgressProps {
  /** 0 to 100. Omit for indeterminate mode. */
  value?: number;
  variant?: ProgressVariant;
  /** Track & wave thickness */
  strokeWidth?: number;
  /** Show the M3 Expressive stop indicator dot at the end of the track */
  stopIndicator?: boolean;
  /** Animate the wave phase */
  animateWave?: boolean;
  className?: string;
  "aria-label"?: string;
}

function buildSineWavePath(
  startX: number,
  endX: number,
  centerY: number,
  amplitude: number,
  wavelength: number,
  phase: number
): string {
  if (endX <= startX) return "";
  if (amplitude < 0.05) {
    return `M ${startX.toFixed(2)} ${centerY.toFixed(2)} L ${endX.toFixed(2)} ${centerY.toFixed(2)}`;
  }
  const step = 2;
  let d = "";
  for (let x = startX; x <= endX; x += step) {
    const y =
      centerY +
      amplitude * Math.sin(((x - startX) / wavelength) * Math.PI * 2 + phase);
    d += x === startX ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  const finalY =
    centerY +
    amplitude * Math.sin(((endX - startX) / wavelength) * Math.PI * 2 + phase);
  d += ` L ${endX.toFixed(2)} ${finalY.toFixed(2)}`;
  return d;
}

export const LinearProgress: React.FC<LinearProgressProps> = ({
  value,
  variant = "flat",
  strokeWidth = 6,
  stopIndicator = true,
  animateWave = true,
  className = "",
  "aria-label": ariaLabel,
}) => {
  const { t } = usePreferences();
  const isDeterminate = typeof value === "number";
  const clamped = isDeterminate ? Math.max(0, Math.min(100, value)) : 0;

  const baseAmplitude = 3.6;
  const targetAmplitude =
    variant !== "wavy" || (isDeterminate && clamped === 100)
      ? 0
      : baseAmplitude;

  const [phase, setPhase] = useState(0);
  const [amplitude, setAmplitude] = useState(targetAmplitude);
  const amplitudeRef = useRef(targetAmplitude);
  const svgRef = useRef<SVGSVGElement>(null);
  const [svgWidth, setSvgWidth] = useState(360);
  const isAtProgressBoundary =
    isDeterminate && (clamped <= 0 || clamped >= 100);

  useEffect(() => {
    if (variant !== "wavy") return;

    const svg = svgRef.current;
    if (!svg) return;

    const updateWidth = () => {
      const width = svg.getBoundingClientRect().width;
      if (width > 0) setSvgWidth(width);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [variant]);

  useEffect(() => {
    const startAmplitude = amplitudeRef.current;
    if (startAmplitude === targetAmplitude) {
      setAmplitude(targetAmplitude);
      return;
    }

    const startTime = performance.now();
    const duration = 300;
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const easedProgress = progress * progress * (3 - 2 * progress);
      const nextAmplitude =
        startAmplitude + (targetAmplitude - startAmplitude) * easedProgress;
      amplitudeRef.current = nextAmplitude;
      setAmplitude(nextAmplitude);
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetAmplitude]);

  useEffect(() => {
    if (
      variant !== "wavy" ||
      !animateWave ||
      isAtProgressBoundary
    ) {
      return;
    }

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPhase((phase) => (phase - dt * 5.2) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [variant, animateWave, isAtProgressBoundary]);

  if (variant === "flat") {
    return (
      <div
        role="progressbar"
        aria-label={ariaLabel ?? t("Progress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={isDeterminate ? clamped : undefined}
        className={`md-linear-progress ${!isDeterminate ? "is-indeterminate" : ""} ${className}`}
        style={{ height: Math.max(strokeWidth, 8) }}
      >
        <div
          className="md-linear-progress__track"
          style={{ height: strokeWidth }}
        >
          <div
            className="md-linear-progress__bar"
            style={
              isDeterminate
                ? { width: `${clamped}%` }
                : undefined
            }
          />
        </div>
        {isDeterminate && stopIndicator && clamped < 98 && (
          <span
            className="md-linear-progress__stop"
            style={{ width: strokeWidth * 0.75, height: strokeWidth * 0.75 }}
          />
        )}
      </div>
    );
  }

  // Wavy Linear Progress (SVG) — flattens smoothly to straight line at 100%
  const wavelength = 24;
  const svgHeight = Math.max(18, strokeWidth + baseAmplitude * 2 + 4);
  const cy = svgHeight / 2;
  const pad = strokeWidth / 2 + 2;
  const usableWidth = svgWidth - pad * 2;

  const activeEndX = isDeterminate
    ? pad + (usableWidth * clamped) / 100
    : pad + usableWidth * 0.45;

  const gap = 8;
  const trackStartX = isDeterminate
    ? Math.min(svgWidth - pad, activeEndX + (clamped > 0 ? gap : 0))
    : pad;

  const indetOffset =
    ((Math.abs(phase) / (Math.PI * 2)) * (usableWidth + 120)) %
      (usableWidth + 120) -
    60;
  const indetStart = Math.max(pad, pad + indetOffset);
  const indetEnd = Math.min(svgWidth - pad, pad + indetOffset + 120);

  const wavePath = isDeterminate
    ? clamped > 0
      ? buildSineWavePath(pad, activeEndX, cy, amplitude, wavelength, phase)
      : ""
    : buildSineWavePath(indetStart, indetEnd, cy, amplitude, wavelength, phase);

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel ?? t("Progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isDeterminate ? clamped : undefined}
      className={`md-linear-progress-wavy ${className}`}
      style={{ width: "100%", display: "flex", alignItems: "center" }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        preserveAspectRatio="none"
        style={{ width: "100%", height: svgHeight, overflow: "visible" }}
      >
        {/* Inactive Track */}
        {isDeterminate ? (
          clamped < 100 && (
            <line
              x1={trackStartX}
              y1={cy}
              x2={svgWidth - pad}
              y2={cy}
              stroke="var(--md-sys-color-surface-container-highest)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )
        ) : (
          <line
            x1={pad}
            y1={cy}
            x2={svgWidth - pad}
            y2={cy}
            stroke="var(--md-sys-color-surface-container-highest)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        )}

        {/* Active Wavy Line (flattens to straight line at 100%) */}
        {wavePath && (
          <path
            d={wavePath}
            fill="none"
            stroke="var(--md-sys-color-primary)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Stop Indicator */}
        {isDeterminate && stopIndicator && clamped < 98 && (
          <circle
            cx={svgWidth - pad}
            cy={cy}
            r={strokeWidth * 0.42}
            fill="var(--md-sys-color-primary)"
          />
        )}
      </svg>
    </div>
  );
};

export interface CircularProgressProps {
  /** 0 to 100. Omit for indeterminate mode. */
  value?: number;
  variant?: ProgressVariant;
  size?: number;
  strokeWidth?: number;
  showValue?: boolean;
  color?: string;
  trackColor?: string;
  className?: string;
  "aria-label"?: string;
}

function buildCircularWavyPath(
  cx: number,
  cy: number,
  radius: number,
  amplitude: number,
  lobes: number,
  startAngleDeg: number,
  sweepAngleDeg: number,
  phase: number
): string {
  if (sweepAngleDeg <= 0.5) return "";
  const steps = Math.max(16, Math.round((sweepAngleDeg / 360) * 140));
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const deg = startAngleDeg + frac * sweepAngleDeg;
    const rad = (deg * Math.PI) / 180;
    const r = radius + amplitude * Math.sin(lobes * rad + phase);
    const x = cx + r * Math.cos(rad);
    const y = cy + r * Math.sin(rad);
    d += i === 0 ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d;
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  value,
  variant = "flat",
  size = 56,
  strokeWidth = 5,
  showValue = false,
  color = "var(--md-sys-color-primary)",
  trackColor = "var(--md-sys-color-surface-container-highest)",
  className = "",
  "aria-label": ariaLabel,
}) => {
  const { t } = usePreferences();
  const isDeterminate = typeof value === "number";
  const clamped = isDeterminate ? Math.max(0, Math.min(100, value)) : 0;

  const baseAmplitude = variant === "wavy" ? Math.max(2, strokeWidth * 0.48) : 0;
  const targetAmplitude =
    variant !== "wavy" || (isDeterminate && clamped === 100)
      ? 0
      : baseAmplitude;

  const [phase, setPhase] = useState(0);
  const [amplitude, setAmplitude] = useState(targetAmplitude);
  const amplitudeRef = useRef(targetAmplitude);
  const isAtProgressBoundary =
    isDeterminate && (clamped <= 0 || clamped >= 100);

  useEffect(() => {
    const startAmplitude = amplitudeRef.current;
    if (startAmplitude === targetAmplitude) {
      setAmplitude(targetAmplitude);
      return;
    }

    const startTime = performance.now();
    const duration = 300;
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const easedProgress = progress * progress * (3 - 2 * progress);
      const nextAmplitude =
        startAmplitude + (targetAmplitude - startAmplitude) * easedProgress;
      amplitudeRef.current = nextAmplitude;
      setAmplitude(nextAmplitude);
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetAmplitude]);

  useEffect(() => {
    if (
      variant !== "wavy" ||
      isAtProgressBoundary
    ) {
      return;
    }

    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPhase((currentPhase) => (currentPhase + dt * 4.5) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [variant, isAtProgressBoundary]);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - strokeWidth / 2 - baseAmplitude - 1;
  const circumference = 2 * Math.PI * radius;

  if (variant === "flat") {
    const dashOffset = circumference * (1 - clamped / 100);
    return (
      <div
        role="progressbar"
        aria-label={ariaLabel ?? t("Circular progress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={isDeterminate ? clamped : undefined}
        className={`md-circular-progress ${!isDeterminate ? "is-indeterminate" : ""} ${className}`}
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            className="md-circular-progress__arc"
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={isDeterminate ? circumference : `${circumference * 0.7} ${circumference}`}
            strokeDashoffset={isDeterminate ? dashOffset : 0}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        </svg>
        {showValue && isDeterminate && (
          <span className="md-circular-progress__label md-label-small">
            {Math.round(clamped)}%
          </span>
        )}
      </div>
    );
  }

  // Wavy Circular Progress — flattens smoothly to a clean circle at 100%
  const sweepDeg = isDeterminate ? (clamped / 100) * 360 : 250;
  const startDeg = isDeterminate ? -90 : -90 + (phase * 180) / Math.PI;
  const wavyPath = buildCircularWavyPath(
    cx,
    cy,
    radius,
    amplitude,
    10,
    startDeg,
    sweepDeg,
    phase
  );

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel ?? t("Circular progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isDeterminate ? clamped : undefined}
      className={`md-circular-progress ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {wavyPath && (
          <path
            d={wavyPath}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      {showValue && isDeterminate && (
        <span className="md-circular-progress__label md-label-small">
          {Math.round(clamped)}%
        </span>
      )}
    </div>
  );
};
