import React from "react";
import { Icon } from "./Icon";
import { usePreferences } from "../../api/preferences";

export type ButtonVariant =
  | "filled"
  | "tonal"
  | "elevated"
  | "outlined"
  | "text"
  | "danger";
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";
export type ButtonShape = "round" | "square" | "icon";
export type ButtonAlign = "center" | "start" | "end";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  align?: ButtonAlign;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  icon?: string;
  trailingProp?: React.ReactNode;
  trailingIcon?: string;
  iconFilled?: boolean;
  iconColor?: string;
  shortcut?: string;
}

const ICON_SIZE_MAP: Record<ButtonSize, number> = {
  xs: 16,
  sm: 18,
  md: 20,
  lg: 22,
  xl: 26,
};

export const Button: React.FC<ButtonProps> = ({
  variant = "filled",
  size = "sm",
  shape = "round",
  icon,
  trailingIcon,
  trailingProp,
  iconFilled = false,
  iconColor,
  className = "",
  children,
  shortcut,
  align = "center",
  ...rest
}) => {
  const iconSize = ICON_SIZE_MAP[size];

  return (
    <button
      className={`md-btn md-btn--${align} md-btn--${variant} md-btn--${size} md-btn--${shape} ${className}`}
      {...rest}
    >
      {icon && (
        <Icon
          name={icon}
          size={iconSize}
          filled={iconFilled}
          style={iconColor ? { color: iconColor } : undefined}
        />
      )}
      {shape !== "icon" && children}
      {shape !== "icon" && (trailingProp || trailingIcon || shortcut) && <span className="ms-auto text-end font-mono font-thin bg-black/10 px-2 rounded">{shortcut}</span>}
      {trailingProp && shape !== "icon" && trailingProp}
      {trailingIcon && shape !== "icon" && <Icon name={trailingIcon} size={iconSize} filled={iconFilled} />}
    </button>
  );
};

export interface SplitButtonProps {
  label: string;
  icon?: string;
  variant?: "filled" | "tonal" | "outlined" | "danger";
  size?: ButtonSize;
  onPrimaryClick?: () => void;
  onMenuClick?: () => void;
  menuIcon?: string;
}

export const SplitButton: React.FC<SplitButtonProps> = ({
  label,
  icon,
  variant = "filled",
  menuIcon = "keyboard_arrow_down",
  size = "md",
  onPrimaryClick,
  onMenuClick,
}) => {
  const { t } = usePreferences();
  return (
    <div className="md-split-btn">
      <Button variant={variant} size={size} icon={icon} onClick={onPrimaryClick}>
        {label}
      </Button>
      <Button
        variant={variant}
        size={size}
        icon={menuIcon}
        aria-label={t("More options")}
        onClick={onMenuClick}
      />
    </div>
  );
};

export interface ButtonGroupOption {
  value: string;
  label?: string;
  ariaLabel?: string;
  icon?: string;
}

export interface ButtonGroupProps {
  options: ButtonGroupOption[];
  value: string;
  onChange: (value: string) => void;
}

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
  options,
  value,
  onChange,
}) => {
  return (
    <div className="md-btn-group" role="group">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            className={`md-btn-group__item ${selected ? "is-selected" : ""}`}
            style={opt.label ? {} : {
              aspectRatio: "1 / 1", padding: 0, justifyContent: "center"
            }}
            onClick={() => onChange(opt.value)}
            aria-pressed={selected}
            aria-label={opt.ariaLabel ?? opt.label}
          >
            {opt.icon && <Icon name={opt.icon} size={18} filled={selected} />}
            {opt.label && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
};

export interface FABProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: "primary" | "secondary" | "tertiary" | "vibrant";
}

export const FAB: React.FC<FABProps> = ({
  icon,
  label,
  size = "md",
  tone = "primary",
  className = "",
  ...rest
}) => {
  const isExtended = Boolean(label);
  const iconSize = size === "lg" ? 30 : size === "sm" ? 20 : 24;

  return (
    <button
      className={`md-fab ${isExtended ? "md-fab--extended" : `md-fab--${size}`} md-fab--${tone} ${className}`}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
      {label && <span>{label}</span>}
    </button>
  );
};
