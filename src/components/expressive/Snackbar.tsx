import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./Icon";
import { CircularProgress } from "./ProgressIndicator";
import { usePreferences } from "../../api/preferences";

export interface SnackbarProps {
  open: boolean;
  message: string;
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
  duration?: number;
}

export const Snackbar: React.FC<SnackbarProps> = ({
  open,
  message,
  icon,
  actionLabel,
  onAction,
  onClose,
  duration = 4000,
}) => {
  const { t } = usePreferences();
  useEffect(() => {
    if (!open || duration <= 0) return;
    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [open, duration, message, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="md-snackbar-portal" aria-live="polite">
      <AnimatePresence>
        {open && (
          <motion.div
            className="md-snackbar"
            initial={{ opacity: 0, y: 36, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 30,
            }}
          >
            {icon && <Icon name={icon} size={20} className="md-snackbar__icon" />}
            <span className="md-body-medium md-snackbar__msg">{message}</span>
            {actionLabel && (
              <button
                type="button"
                className="md-snackbar__action"
                onClick={() => {
                  onAction?.();
                  onClose();
                }}
              >
                {actionLabel}
              </button>
            )}
            <button
              type="button"
              className="md-snackbar__close"
              onClick={onClose}
              aria-label={t("Close notification")}
            >
              <Icon name="close" size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};

export interface ProgressSnackbarProps {
  open: boolean;
  message: string;
  subMessage?: string;
  /** 0 to 100. Omit for indeterminate wavy progress. */
  progress?: number;
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
  bottomOffset?: number;
}

export const ProgressSnackbar: React.FC<ProgressSnackbarProps> = ({
  open,
  message,
  subMessage,
  progress,
  icon = "sync",
  actionLabel,
  onAction,
  onClose,
  bottomOffset = 24,
}) => {
  const { t } = usePreferences();
  if (typeof document === "undefined") return null;

  const isDone = typeof progress === "number" && progress >= 100;

  return createPortal(
    <div
      className="md-snackbar-portal"
      style={{ bottom: bottomOffset }}
      aria-live="polite"
    >
      <AnimatePresence>
        {open && (
          <motion.div
            className="md-snackbar md-snackbar--progress"
            initial={{ opacity: 0, y: 36, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 30,
            }}
          >
            <div className="md-snackbar__wavy-icon">
              <CircularProgress
                variant="wavy"
                value={progress}
                size={40}
                strokeWidth={3.2}
                color="var(--md-sys-color-inverse-primary)"
                trackColor="color-mix(in srgb, var(--md-sys-color-inverse-on-surface) 22%, transparent)"
              />
              <span className="md-snackbar__wavy-center">
                <Icon
                  name={isDone ? "check" : icon}
                  size={18}
                  filled={isDone}
                />
              </span>
            </div>

            <div className="md-snackbar__text-col">
              <span className="md-body-medium md-snackbar__msg">{message}</span>
              {(subMessage || typeof progress === "number") && (
                <span className="md-body-small md-snackbar__sub">
                  {subMessage}
                  {subMessage && typeof progress === "number" ? " • " : ""}
                  {typeof progress === "number" ? `${Math.round(progress)}%` : ""}
                </span>
              )}
            </div>

            {actionLabel && (
              <button
                type="button"
                className="md-snackbar__action"
                onClick={onAction}
              >
                {actionLabel}
              </button>
            )}

            {onClose && (
              <button
                type="button"
                className="md-snackbar__close"
                onClick={onClose}
                aria-label={t("Close progress")}
              >
                <Icon name="close" size={18} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};
