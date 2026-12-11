import React from "react";
import { Icon } from "./Icon";
import { usePreferences } from "../../api/preferences";

export interface ChipProps {
  label: string;
  variant?: "assist" | "filter" | "input" | "suggestion";
  selected?: boolean;
  elevated?: boolean;
  icon?: string;
  onClick?: () => void;
  onRemove?: () => void;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  variant = "assist",
  selected = false,
  elevated = false,
  icon,
  onClick,
  onRemove,
}) => {
  const { t } = usePreferences();
  const showCheck = variant === "filter" && selected;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`md-chip ${selected ? "md-chip--selected" : ""} ${elevated ? "md-chip--elevated" : ""}`}
    >
      {showCheck ? (
        <Icon name="check" size={18} />
      ) : (
        icon && <Icon name={icon} size={18} filled={selected} />
      )}
      <span>{label}</span>
      {variant === "input" && onRemove && (
        <button
          type="button"
          className="md-chip__close"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={t("Remove {name}", { name: label })}
        >
          <Icon name="close" size={15} />
        </button>
      )}
    </div>
  );
};
