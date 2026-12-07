import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./Icon";
import { FAB } from "./Button";
import { Tooltip } from "./Tooltip";

export interface FloatingToolbarItem {
  id: string;
  icon: string;
  label?: string;
  ariaLabel?: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export interface FloatingToolbarFab {
  icon: string;
  label?: string;
  tone?: "primary" | "secondary" | "tertiary" | "vibrant";
  onClick?: () => void;
}

export interface FloatingToolbarProps {
  items: FloatingToolbarItem[];
  variant?: "standard" | "vibrant";
  orientation?: "horizontal" | "vertical";
  fab?: FloatingToolbarFab;
  visible?: boolean;
  /** When true, fixes the toolbar at the bottom center of the viewport */
  floating?: boolean;
  className?: string;
}

export const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
  items,
  variant = "standard",
  orientation = "horizontal",
  fab,
  visible = true,
  floating = false,
  className = "",
}) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="toolbar"
          aria-orientation={orientation}
          className={`md-floating-toolbar-group md-floating-toolbar-group--${orientation} ${
            floating ? "is-floating" : ""
          } ${className}`}
          initial={{ opacity: 0, y: 18, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.92 }}
          transition={{
            type: "spring",
            stiffness: 420,
            damping: 28,
          }}
        >
          <div
            className={`md-floating-toolbar md-floating-toolbar--${variant} md-floating-toolbar--${orientation}`}
          >
            {items.map((item) => {
              const iconOnly = !item.label;
              const btn = (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  aria-label={item.ariaLabel ?? item.label ?? item.icon}
                  aria-pressed={item.active}
                  className={`md-floating-toolbar__item ${
                    iconOnly ? "is-icon-only" : ""
                  } ${item.active ? "is-active" : ""}`}
                  onClick={item.onClick}
                >
                  <Icon name={item.icon} size={22} filled={item.active} />
                  {item.label && <span>{item.label}</span>}
                </button>
              );

              if (iconOnly && item.ariaLabel) {
                return (
                  <Tooltip
                    key={item.id}
                    content={item.ariaLabel}
                    placement={orientation === "vertical" ? "right" : "top"}
                  >
                    {btn}
                  </Tooltip>
                );
              }

              return btn;
            })}
          </div>

          {fab && (
            <FAB
              icon={fab.icon}
              label={fab.label}
              tone={fab.tone ?? (variant === "vibrant" ? "vibrant" : "primary")}
              size="md"
              onClick={fab.onClick}
              aria-label={fab.label ?? fab.icon}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
