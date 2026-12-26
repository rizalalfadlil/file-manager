import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

export type TooltipPlacement =
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export interface TooltipProps {
  /** Simple text or rich title */
  content: string | React.ReactNode;
  /** Optional supporting text turns this into an M3 Rich Tooltip */
  supportingText?: string | React.ReactNode;
  placement?: TooltipPlacement;
  /** Extra classes for the wrapper element */
  className?: string;
  children: React.ReactNode;
}

const ORIGIN_OFFSET: Record<TooltipPlacement, { x: number; y: number }> = {
  top: { x: 0, y: 6 },
  bottom: { x: 0, y: -6 },
  left: { x: 6, y: 0 },
  right: { x: -6, y: 0 },
  "top-left": { x: 0, y: 6 },
  "top-right": { x: 0, y: 6 },
  "bottom-left": { x: 0, y: -6 },
  "bottom-right": { x: 0, y: -6 },
};

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  supportingText,
  placement = "top",
  className,
  children,
}) => {
  const [visible, setVisible] = useState(false);
  const isRich = Boolean(supportingText);
  const offset = ORIGIN_OFFSET[placement];

  return (
    <span
      className={`md-tooltip-wrapper${className ? ` ${className}` : ""}`}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      <AnimatePresence>
        {visible && (
          <motion.span
            role="tooltip"
            className={`md-tooltip md-tooltip--${placement} ${isRich ? "md-tooltip--rich" : ""}`}
            initial={{ opacity: 0, scale: 0.86, x: offset.x, y: offset.y }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: offset.x, y: offset.y }}
            transition={{
              type: "spring",
              stiffness: 500,
              damping: 30,
            }}
          >
            <span className={isRich ? "md-title-small" : "md-label-medium"}>
              {content}
            </span>
            {supportingText && (
              <span className="md-body-small md-tooltip__sub">
                {supportingText}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};
