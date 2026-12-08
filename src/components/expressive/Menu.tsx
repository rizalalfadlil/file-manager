import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./Icon";
import { ScrollArea } from "./ScrollArea";

export interface MenuItem {
  id: string;
  label?: string;
  icon?: string;
  shortcut?: string;
  danger?: boolean;
  selected?: boolean;
  disabled?: boolean;
  divider?: boolean;
  onSelect?: () => void;
}

/** Alias for backwards compatibility */
export type ContextMenuItem = MenuItem;

export type MenuPlacement =
  | "bottom-start"
  | "bottom-end"
  | "top-start"
  | "top-end"
  | "right-start"
  | "left-start";

export interface AnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface MenuProps {
  open: boolean;
  /** Bounding rect or HTMLElement of the trigger button */
  anchorEl?: HTMLElement | null;
  anchorRect?: AnchorRect | null;
  placement?: MenuPlacement;
  gap?: number;
  width?: number;
  items: MenuItem[];
  onClose: () => void;
}

export interface ContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  width?: number;
  items: MenuItem[];
  onClose: () => void;
}

interface MenuSurfaceProps {
  open: boolean;
  x: number;
  y: number;
  width: number;
  transformOrigin: string;
  initialOffset: { x: number; y: number };
  items: MenuItem[];
  onClose: () => void;
}

const MenuSurface: React.FC<MenuSurfaceProps> = ({
  open,
  x,
  y,
  width,
  transformOrigin,
  initialOffset,
  items,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={menuRef}
          role="menu"
          className="md-context-menu"
          style={{
            left: x,
            top: y,
            width,
            transformOrigin,
          }}
          initial={{
            opacity: 0,
            scale: 0.84,
            x: initialOffset.x,
            y: initialOffset.y,
          }}
          animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
          exit={{
            opacity: 0,
            scale: 0.88,
            x: initialOffset.x * 0.6,
            y: initialOffset.y * 0.6,
          }}
          transition={{
            type: "spring",
            stiffness: 460,
            damping: 28,
          }}
        >
          <ScrollArea maxHeight={320}>
            {items.map((item) =>
            item.divider ? (
              <div key={item.id} className="md-context-menu__divider" />
            ) : (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={`md-context-menu__item ${item.danger ? "is-danger" : ""} ${item.selected ? "is-selected" : ""}`}
                onClick={() => {
                  item.onSelect?.();
                  onClose();
                }}
              >
                {item.icon && <Icon name={item.icon} size={18} />}
                <span className="md-context-menu__label">{item.label}</span>
                {item.shortcut && (
                  <span className="md-context-menu__shortcut">
                    {item.shortcut}
                  </span>
                )}
              </button>
            )
          )}
          </ScrollArea>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export const ContextMenu: React.FC<ContextMenuProps> = ({
  open,
  x,
  y,
  width = 228,
  items,
  onClose,
}) => {
  const approxHeight = items.length * 40 + 16;
  const clampedX =
    typeof window !== "undefined"
      ? Math.max(12, Math.min(x, window.innerWidth - width - 12))
      : x;
  const clampedY =
    typeof window !== "undefined"
      ? Math.max(12, Math.min(y, window.innerHeight - approxHeight - 12))
      : y;

  return (
    <MenuSurface
      open={open}
      x={clampedX}
      y={clampedY}
      width={width}
      transformOrigin="top left"
      initialOffset={{ x: 0, y: -6 }}
      items={items}
      onClose={onClose}
    />
  );
};

export const Menu: React.FC<MenuProps> = ({
  open,
  anchorEl,
  anchorRect,
  placement = "bottom-start",
  gap = 8,
  width = 228,
  items,
  onClose,
}) => {
  const [pos, setPos] = useState<{
    x: number;
    y: number;
    origin: string;
    offset: { x: number; y: number };
  }>({
    x: 12,
    y: 12,
    origin: "top left",
    offset: { x: 0, y: -8 },
  });

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    const rect = anchorRect ?? anchorEl?.getBoundingClientRect();
    if (!rect) return;

    const approxHeight = items.reduce(
      (acc, it) => acc + (it.divider ? 9 : 40),
      16
    );

    let x = rect.left;
    let y = rect.bottom + gap;
    let origin = "top left";
    let offset = { x: 0, y: -8 };

    switch (placement) {
      case "bottom-start":
        x = rect.left;
        y = rect.bottom + gap;
        origin = "top left";
        offset = { x: 0, y: -8 };
        break;
      case "bottom-end":
        x = rect.right - width;
        y = rect.bottom + gap;
        origin = "top right";
        offset = { x: 0, y: -8 };
        break;
      case "top-start":
        x = rect.left;
        y = rect.top - approxHeight - gap;
        origin = "bottom left";
        offset = { x: 0, y: 8 };
        break;
      case "top-end":
        x = rect.right - width;
        y = rect.top - approxHeight - gap;
        origin = "bottom right";
        offset = { x: 0, y: 8 };
        break;
      case "right-start":
        x = rect.right + gap;
        y = rect.top;
        origin = "top left";
        offset = { x: -8, y: 0 };
        break;
      case "left-start":
        x = rect.left - width - gap;
        y = rect.top;
        origin = "top right";
        offset = { x: 8, y: 0 };
        break;
    }

    const clampedX = Math.max(12, Math.min(x, window.innerWidth - width - 12));
    const clampedY = Math.max(
      12,
      Math.min(y, window.innerHeight - approxHeight - 12)
    );

    setPos({ x: clampedX, y: clampedY, origin, offset });
  }, [open, anchorEl, anchorRect, placement, gap, width, items]);

  return (
    <MenuSurface
      open={open}
      x={pos.x}
      y={pos.y}
      width={width}
      transformOrigin={pos.origin}
      initialOffset={pos.offset}
      items={items}
      onClose={onClose}
    />
  );
};
