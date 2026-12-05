import React from "react";
import { Icon } from "./Icon";

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}

export const Switch: React.FC<SwitchProps> = ({ checked, onChange, label }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`md-switch ${checked ? "is-checked" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="md-switch__thumb">
        <Icon name={checked ? "check" : "close"} size={14} weight={700} />
      </span>
    </button>
  );
};

export interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  label?: string;
}

export const Slider: React.FC<SliderProps> = ({
  value,
  min = 0,
  max = 100,
  onChange,
  label,
}) => {
  const pct = ((value - min) / (max - min)) * 100;

  return (
    <div className="md-slider-wrap">
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="md-slider"
        style={{
          background: `linear-gradient(to right, var(--md-sys-color-primary) 0%, var(--md-sys-color-primary) ${pct}%, var(--md-sys-color-surface-container-highest) ${pct}%, var(--md-sys-color-surface-container-highest) 100%)`,
        }}
      />
      <span
        className="md-label-large"
        style={{
          minWidth: 36,
          textAlign: "right",
          color: "var(--md-sys-color-primary)",
        }}
      >
        {value}
      </span>
    </div>
  );
};

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  variant?: "filled" | "outlined";
  leadingIcon?: string;
  trailingIcon?: string;
  supportingText?: string;
}

export const TextField: React.FC<TextFieldProps> = ({
  label,
  variant = "outlined",
  leadingIcon,
  trailingIcon,
  supportingText,
  className = "",
  ...rest
}) => {
  return (
    <div className={`md-textfield md-textfield--${variant} ${className}`}>
      <label className="md-label-medium" style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
        {label}
      </label>
      <div className="md-textfield__box">
        {leadingIcon && (
          <Icon
            name={leadingIcon}
            size={20}
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          />
        )}
        <input className="md-textfield__input" {...rest} />
        {trailingIcon && (
          <Icon
            name={trailingIcon}
            size={20}
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          />
        )}
      </div>
      {supportingText && (
        <span className="md-body-small" style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
          {supportingText}
        </span>
      )}
    </div>
  );
};

export interface BadgeProps {
  children: React.ReactNode;
  tone?: "error" | "primary" | "tertiary";
}

export const Badge: React.FC<BadgeProps> = ({ children, tone = "error" }) => {
  const toneClass = tone === "error" ? "" : `md-badge--${tone}`;
  return <span className={`md-badge ${toneClass}`}>{children}</span>;
};
