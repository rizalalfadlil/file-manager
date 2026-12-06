import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./Icon";

export interface DialogOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Bounding rect of the trigger element so the dialog springs from it */
  originRect?: DialogOriginRect | null;
  icon?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  closeOnBackdrop?: boolean;
  maxWidth?: number;
}

export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  originRect,
  icon,
  title,
  description,
  children,
  actions,
  closeOnBackdrop = true,
  maxWidth = 440,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const offset = (() => {
    if (!originRect || typeof window === "undefined") {
      return { x: 0, y: 24, scale: 0.9 };
    }
    const triggerCx = originRect.left + originRect.width / 2;
    const triggerCy = originRect.top + originRect.height / 2;
    const viewCx = window.innerWidth / 2;
    const viewCy = window.innerHeight / 2;
    return {
      x: triggerCx - viewCx,
      y: triggerCy - viewCy,
      scale: 0.2,
    };
  })();

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="md-dialog-portal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-dialog-title"
        >
          <motion.div
            className="md-dialog-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => {
              if (closeOnBackdrop) onClose();
            }}
          />
          <motion.div
            className="md-dialog"
            style={{ maxWidth }}
            initial={{
              opacity: 0,
              x: offset.x,
              y: offset.y,
              scale: offset.scale,
              borderRadius: 48,
            }}
            animate={{
              opacity: 1,
              x: 0,
              y: 0,
              scale: 1,
              borderRadius: 28,
            }}
            exit={{
              opacity: 0,
              x: offset.x,
              y: offset.y,
              scale: offset.scale,
              borderRadius: 48,
            }}
            transition={{
              type: "spring",
              stiffness: 380,
              damping: 30,
              mass: 0.85,
            }}
          >
            {icon && (
              <div className="md-dialog__icon">
                <Icon name={icon} size={26} filled />
              </div>
            )}
            <h3 id="md-dialog-title" className="md-headline-small md-dialog__title">
              {title}
            </h3>
            {description && (
              <p className="md-body-medium md-dialog__desc">{description}</p>
            )}
            {children && <div className="md-dialog__content">{children}</div>}
            {actions && <div className="md-dialog__actions">{actions}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
