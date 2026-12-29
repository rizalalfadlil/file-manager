import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./Icon";
import { ScrollArea } from "./ScrollArea";
import { ShapeContainer } from "./Shapes";

export type SelectVariant = "filled" | "outlined";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  icon?: string;
  disabled?: boolean;
}

export interface SelectProps {
  label?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  variant?: SelectVariant;
  leadingIcon?: string;
  trailingIcon?: string;
  supportingText?: string;
  disabled?: boolean;
  menuWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}

interface SelectMenuPosition {
  x: number;
  y: number;
  width: number;
  origin: string;
  offset: { x: number; y: number };
}

const MENU_GAP = 8;
const MENU_MAX_HEIGHT = 280;
const OPTION_HEIGHT = 44;
const MENU_VERTICAL_PADDING = 16;

function calculateMenuPosition(
  rect: DOMRect,
  menuWidth: number | undefined,
  optionCount: number,
): SelectMenuPosition {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const maxWidth = Math.max(160, viewportWidth - 24);
  const width = Math.min(Math.max(rect.width, menuWidth ?? 0), maxWidth);
  const estimatedHeight = Math.min(
    MENU_MAX_HEIGHT + MENU_VERTICAL_PADDING,
    optionCount * OPTION_HEIGHT + MENU_VERTICAL_PADDING,
  );
  const spaceBelow = viewportHeight - rect.bottom - MENU_GAP - 12;
  const spaceAbove = rect.top - MENU_GAP - 12;
  const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
  const availableSpace = Math.max(96, openUp ? spaceAbove : spaceBelow);
  const height = Math.min(estimatedHeight, availableSpace);
  const x = Math.max(12, Math.min(rect.left, viewportWidth - width - 12));
  const y = openUp ? rect.top - MENU_GAP - height : rect.bottom + MENU_GAP;

  return {
    x,
    y,
    width,
    origin: openUp ? "bottom left" : "top left",
    offset: { x: 0, y: openUp ? 8 : -8 },
  };
}

export const Select: React.FC<SelectProps> = ({
  label,
  options,
  value,
  defaultValue = "",
  onChange,
  placeholder,
  variant = "outlined",
  leadingIcon,
  trailingIcon = "keyboard_arrow_down",
  supportingText,
  disabled = false,
  menuWidth,
  className = "",
  style,
}) => {
  const generatedId = useId();
  const controlId = `${generatedId}-control`;
  const labelId = `${controlId}-label`;
  const valueId = `${controlId}-value`;
  const supportingId = `${controlId}-supporting`;
  const listId = `${controlId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<SelectMenuPosition | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : uncontrolledValue;
  const selectedIndex = options.findIndex((option) => option.value === currentValue);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const firstEnabledIndex = options.findIndex((option) => !option.disabled);
  const hasOptionIcons = options.some((option) => Boolean(option.icon));

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMenuPosition(calculateMenuPosition(rect, menuWidth, options.length));
  }, [menuWidth, options.length]);

  const openMenu = () => {
    if (disabled || options.length === 0) return;
    updatePosition();
    setActiveIndex(
      selectedIndex >= 0 && !options[selectedIndex].disabled
        ? selectedIndex
        : firstEnabledIndex,
    );
    setOpen(true);
  };

  const closeMenu = () => setOpen(false);

  const handleSelect = (option: SelectOption) => {
    if (option.disabled) return;
    if (!isControlled) {
      setUncontrolledValue(option.value);
    }
    onChange?.(option.value);
    closeMenu();
    triggerRef.current?.focus({ preventScroll: true });
  };

  const enabledIndexes = options.reduce<number[]>((indexes, option, index) => {
    if (!option.disabled) indexes.push(index);
    return indexes;
  }, []);

  const moveActive = (step: number) => {
    if (enabledIndexes.length === 0) return;
    const currentPosition = enabledIndexes.indexOf(activeIndex);
    const nextPosition =
      currentPosition === -1
        ? step > 0
          ? 0
          : enabledIndexes.length - 1
        : (currentPosition + step + enabledIndexes.length) % enabledIndexes.length;
    setActiveIndex(enabledIndexes[nextPosition]);
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (!open) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      if (enabledIndexes[0] !== undefined) setActiveIndex(enabledIndexes[0]);
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      const lastIndex = enabledIndexes[enabledIndexes.length - 1];
      if (lastIndex !== undefined) setActiveIndex(lastIndex);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const optionIndex = activeIndex >= 0 ? activeIndex : selectedIndex;
      const option = options[optionIndex];
      if (option && !option.disabled) handleSelect(option);
      return;
    }

    if (event.key === "Tab") {
      closeMenu();
    }
  };

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    document
      .getElementById(`${listId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, listId, open]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedIcon = selectedOption?.icon ? (
    <ShapeContainer
      shape="cookie-6"
      size={34}
      bg="var(--md-sys-color-primary-container)"
      color="var(--md-sys-color-on-primary-container)"
      className="md-select__leading-shape"
    >
      <Icon name={selectedOption.icon} size={18} />
    </ShapeContainer>
  ) : leadingIcon ? (
    <Icon name={leadingIcon} size={20} className="md-select__leading-icon" />
  ) : null;

  return (
    <>
      <div
        className={`md-select md-select--${variant} ${open ? "is-open" : ""} ${className}`}
        style={style}
      >
        {label && (
          <label
            id={labelId}
            htmlFor={controlId}
            className="md-label-medium md-select__label"
          >
            {label}
          </label>
        )}
        <button
          id={controlId}
          ref={triggerRef}
          type="button"
          role="combobox"
          className="md-select__box"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
          }
          aria-labelledby={`${labelId} ${valueId}`}
          aria-describedby={supportingText ? supportingId : undefined}
          onClick={() => (open ? closeMenu() : openMenu())}
          onKeyDown={handleTriggerKeyDown}
          onBlur={() => {
            if (open) closeMenu();
          }}
        >
          {selectedIcon}
          <span
            className={`md-select__value ${selectedOption ? "" : "is-placeholder"}`}
          >
            {selectedOption?.label ?? placeholder ?? ""}
          </span>
          <Icon
            name={trailingIcon}
            size={20}
            className={`md-select__arrow ${open ? "is-open" : ""}`}
          />
        </button>
        <span id={valueId} className="md-select__sr-only">
          {selectedOption?.label ?? placeholder ?? ""}
        </span>
        {supportingText && (
          <span id={supportingId} className="md-body-small md-select__supporting">
            {supportingText}
          </span>
        )}
      </div>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && menuPosition && (
              <motion.div
                ref={menuRef}
                id={listId}
                role="listbox"
                aria-label={label}
                className="md-select__menu"
                style={{
                  left: menuPosition.x,
                  top: menuPosition.y,
                  width: menuPosition.width,
                  transformOrigin: menuPosition.origin,
                }}
                initial={{
                  opacity: 0,
                  scale: 0.9,
                  x: menuPosition.offset.x,
                  y: menuPosition.offset.y,
                }}
                animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.94,
                  x: menuPosition.offset.x * 0.6,
                  y: menuPosition.offset.y * 0.6,
                }}
                transition={{
                  type: "spring",
                  stiffness: 460,
                  damping: 30,
                }}
                onMouseDown={(event) => event.preventDefault()}
              >
                <ScrollArea maxHeight={MENU_MAX_HEIGHT}>
                  {options.map((option, index) => {
                    const isSelected = option.value === currentValue;
                    const isActive = index === activeIndex;
                    return (
                      <div
                        key={`${option.value}-${index}`}
                        id={`${listId}-option-${index}`}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={option.disabled || undefined}
                        className={`md-select__option ${isSelected ? "is-selected" : ""} ${isActive ? "is-active" : ""} ${option.disabled ? "is-disabled" : ""}`}
                        onMouseEnter={() => {
                          if (!option.disabled) setActiveIndex(index);
                        }}
                        onClick={() => handleSelect(option)}
                      >
                        {hasOptionIcons &&
                          (option.icon ? (
                            <ShapeContainer
                              shape="cookie-6"
                              size={34}
                              bg="var(--md-sys-color-primary-container)"
                              color="var(--md-sys-color-on-primary-container)"
                              className="md-select__option-shape"
                            >
                              <Icon name={option.icon} size={18} />
                            </ShapeContainer>
                          ) : (
                            <span className="md-select__option-icon-spacer" />
                          ))}
                        <span className="md-select__option-main">
                          <span className="md-select__option-label">
                            {option.label}
                          </span>
                          {option.description && (
                            <span className="md-select__option-description">
                              {option.description}
                            </span>
                          )}
                        </span>
                        {isSelected && (
                          <Icon
                            name="check"
                            size={18}
                            className="md-select__option-check"
                          />
                        )}
                      </div>
                    );
                  })}
                </ScrollArea>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
};
