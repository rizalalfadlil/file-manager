import { useEffect, useState } from "react";
import { Button, Dialog, DialogOriginRect, Icon } from "../expressive";
import type { WallpaperTarget } from "../../api/fs";
import { usePreferences } from "../../api/preferences";

export interface WallpaperDialogTarget {
  name: string;
  path: string;
}

interface WallpaperDialogProps {
  open: boolean;
  target: WallpaperDialogTarget | null;
  originRect?: DialogOriginRect | null;
  applying?: boolean;
  onClose: () => void;
  onApply: (target: WallpaperTarget) => void;
}

const OPTIONS: {
  id: WallpaperTarget;
  icon: string;
  label: string;
  description: string;
}[] = [
  {
    id: "desktop",
    icon: "wallpaper",
    label: "Wallpaper",
    description: "Set as desktop wallpaper",
  },
  {
    id: "lockscreen",
    icon: "lock",
    label: "Lock screen",
    description: "Set as lock screen wallpaper",
  },
  {
    id: "both",
    icon: "layers",
    label: "Both",
    description: "Set as desktop and lock screen wallpaper",
  },
];

export default function WallpaperDialog({
  open,
  target,
  originRect,
  applying = false,
  onClose,
  onApply,
}: WallpaperDialogProps) {
  const { t } = usePreferences();
  const [selected, setSelected] = useState<WallpaperTarget>("desktop");

  useEffect(() => {
    if (open) setSelected("desktop");
  }, [open, target?.path]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      originRect={originRect}
      icon="wallpaper"
      title={t("Set as Wallpaper")}
      description={
        target
          ? t('Choose where to apply "{name}"', { name: target.name })
          : undefined
      }
      maxWidth={440}
      actions={
        <>
          <Button onClick={() => onApply(selected)} disabled={applying}>
            {t("Apply")}
          </Button>
          <Button variant="text" onClick={onClose}>
            {t("Cancel")}
          </Button>
        </>
      }
    >
      <div
        role="radiogroup"
        aria-label={t("Set as Wallpaper")}
        className="flex flex-col gap-1"
      >
        {OPTIONS.map((option) => {
          const isSelected = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelected(option.id)}
              className={`md-file-item flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                isSelected ? "is-selected" : ""
              }`}
            >
              <Icon
                name={
                  isSelected ? "radio_button_checked" : "radio_button_unchecked"
                }
                size={20}
              />
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container)",
                }}
              >
                <Icon
                  name={option.icon}
                  size={20}
                  style={{ color: "var(--md-sys-color-primary)" }}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {t(option.label)}
                </span>
                <span className="block text-xs opacity-70">
                  {t(option.description)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}
