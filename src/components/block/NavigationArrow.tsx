import { useState } from "react";
import {
  ExpressiveShapeName,
  Icon,
  ShapeContainer,
  Tooltip,
  TooltipPlacement,
} from "../expressive";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";

interface NavShapeButtonProps {
  shape: ExpressiveShapeName;
  icon: string;
  label: string;
  disabled?: boolean;
  bg?: string;
  color?: string;
  spinOnClick?: boolean;
  tooltipPlacement?: TooltipPlacement;
  onClick: () => void;
}

function NavShapeButton({
  shape,
  icon,
  label,
  disabled = false,
  bg = "var(--md-sys-color-secondary-container)",
  color = "var(--md-sys-color-on-secondary-container)",
  spinOnClick = false,
  tooltipPlacement = "bottom",
  onClick,
}: NavShapeButtonProps) {
  const [spinCount, setSpinCount] = useState(0);

  return (
    <Tooltip content={label} placement={tooltipPlacement}>
      <button
        type="button"
        className="md-shape-btn"
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          if (spinOnClick) setSpinCount((c) => c + 1);
          onClick();
        }}
      >
        <ShapeContainer
          shape={shape}
          size={40}
          bg={disabled ? "var(--md-sys-color-surface-container-highest)" : bg}
          color={disabled ? "var(--md-sys-color-on-surface-variant)" : color}
        >
          <Icon
            name={icon}
            size={20}
            style={
              spinOnClick
                ? {
                    transform: `rotate(${spinCount * 360}deg)`,
                    transition: "transform 480ms cubic-bezier(0.34, 1.35, 0.35, 1)",
                  }
                : undefined
            }
          />
        </ShapeContainer>
      </button>
    </Tooltip>
  );
}

type NavigationArrowProps = {
  onNavigate?: () => void;
};

export default function NavigationArrow({ onNavigate }: NavigationArrowProps) {
  const { canGoBack, canGoForward, canGoUp, goBack, goForward, goUp, refresh } =
    useNavigation();
  const { t } = usePreferences();

  return (
    <section className="flex items-center justify-between gap-2">
      <NavShapeButton
        shape="squircle"
        icon="arrow_back"
        label={t("Previous Folder (Alt + Left Arrow)")}
        disabled={!canGoBack}
        tooltipPlacement="bottom-left"
        onClick={() => {
          goBack();
          onNavigate?.();
        }}
      />
      <NavShapeButton
        shape="squircle"
        icon="arrow_forward"
        label={t("Reopen Closed Folder (Alt + Right Arrow)")}
        disabled={!canGoForward}
        tooltipPlacement="bottom-left"
        onClick={() => {
          goForward();
          onNavigate?.();
        }}
      />
      <NavShapeButton
        shape="arch"
        icon="arrow_upward"
        label={t("Parent Folder (Alt + Up Arrow)")}
        disabled={!canGoUp}
        bg="var(--md-sys-color-primary-container)"
        color="var(--md-sys-color-on-primary-container)"
        tooltipPlacement="bottom"
        onClick={() => {
          goUp();
          onNavigate?.();
        }}
      />
      <NavShapeButton
        shape="cookie-9"
        icon="refresh"
        label={t("Refresh (F5 or Ctrl + R)")}
        bg="var(--md-sys-color-tertiary-container)"
        color="var(--md-sys-color-on-tertiary-container)"
        spinOnClick
        tooltipPlacement="bottom-right"
        onClick={() => {
          refresh();
          onNavigate?.();
        }}
      />
    </section>
  );
}
