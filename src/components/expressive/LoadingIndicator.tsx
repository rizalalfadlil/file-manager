import React, { useEffect, useState } from "react";
import { ExpressiveShape, ExpressiveShapeName } from "./Shapes";
import { usePreferences } from "../../api/preferences";

const MORPH_SEQUENCE: ExpressiveShapeName[] = [
  "cookie-4",
  "soft-burst",
  "cookie-9",
  "flower",
  "gem",
  "cookie-6",
];

export interface LoadingIndicatorProps {
  size?: number;
  contained?: boolean;
}

/**
 * Material 3 Expressive Morphing Loading Indicator
 * Cycles through expressive shapes with spring rotation.
 */
export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  size = 48,
  contained = false,
}) => {
  const [step, setStep] = useState(0);
  const { t } = usePreferences();

  useEffect(() => {
    const id = setInterval(() => {
      setStep((s) => (s + 1) % MORPH_SEQUENCE.length);
    }, 650);
    return () => clearInterval(id);
  }, []);

  const shape = MORPH_SEQUENCE[step];
  const rotation = step * 45;

  return (
    <div
      role="progressbar"
      aria-label={t("Loading")}
      style={{
        width: contained ? size + 20 : size,
        height: contained ? size + 20 : size,
        borderRadius: "50%",
        backgroundColor: contained ? "var(--md-sys-color-primary-container)" : "transparent",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ExpressiveShape
        shape={shape}
        size={size}
        fill={contained ? "var(--md-sys-color-on-primary-container)" : "var(--md-sys-color-primary)"}
        style={{
          transform: `rotate(${rotation}deg)`,
          transition:
            "transform 550ms cubic-bezier(0.34, 1.35, 0.35, 1)",
        }}
      />
    </div>
  );
};
