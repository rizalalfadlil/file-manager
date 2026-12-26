import {
  Carousel,
  ExpressiveShape,
  ExpressiveShapeName,
  Icon,
  ShapeContainer,
} from "../expressive";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";

interface ShortcutTheme {
  shape: ExpressiveShapeName;
  decoShape: ExpressiveShapeName;
  gradient: string;
  badgeBg: string;
  badgeColor: string;
  decoColor: string;
}

const SHORTCUT_THEMES: Record<string, ShortcutTheme> = {
  Desktop: {
    shape: "squircle",
    decoShape: "cookie-9",
    gradient:
      "linear-gradient(135deg, var(--md-sys-color-primary-container) 0%, color-mix(in srgb, var(--md-sys-color-primary) 24%, var(--md-sys-color-surface-container-high)) 100%)",
    badgeBg: "var(--md-sys-color-primary)",
    badgeColor: "var(--md-sys-color-on-primary)",
    decoColor: "color-mix(in srgb, var(--md-sys-color-primary) 16%, transparent)",
  },
  Videos: {
    shape: "cookie-6",
    decoShape: "soft-burst",
    gradient:
      "linear-gradient(135deg, var(--md-sys-color-tertiary-container) 0%, color-mix(in srgb, var(--md-sys-color-tertiary) 26%, var(--md-sys-color-surface-container-high)) 100%)",
    badgeBg: "var(--md-sys-color-tertiary)",
    badgeColor: "var(--md-sys-color-on-tertiary)",
    decoColor: "color-mix(in srgb, var(--md-sys-color-tertiary) 18%, transparent)",
  },
  Music: {
    shape: "flower",
    decoShape: "bun",
    gradient:
      "linear-gradient(135deg, var(--md-sys-color-secondary-container) 0%, color-mix(in srgb, var(--md-sys-color-primary-container) 65%, var(--md-sys-color-tertiary-container)) 100%)",
    badgeBg: "var(--md-sys-color-secondary)",
    badgeColor: "var(--md-sys-color-on-secondary)",
    decoColor: "color-mix(in srgb, var(--md-sys-color-secondary) 18%, transparent)",
  },
  Downloads: {
    shape: "soft-burst",
    decoShape: "arch",
    gradient:
      "linear-gradient(135deg, color-mix(in srgb, var(--md-sys-color-primary) 22%, var(--md-sys-color-surface-container)) 0%, var(--md-sys-color-tertiary-container) 100%)",
    badgeBg: "var(--md-sys-color-on-primary-container)",
    badgeColor: "var(--md-sys-color-primary-container)",
    decoColor: "color-mix(in srgb, var(--md-sys-color-primary) 15%, transparent)",
  },
  Documents: {
    shape: "gem",
    decoShape: "slanted",
    gradient:
      "linear-gradient(135deg, var(--md-sys-color-surface-container-highest) 0%, var(--md-sys-color-secondary-container) 100%)",
    badgeBg: "var(--md-sys-color-primary)",
    badgeColor: "var(--md-sys-color-on-primary)",
    decoColor: "color-mix(in srgb, var(--md-sys-color-on-surface) 8%, transparent)",
  },
  Pictures: {
    shape: "cookie-9",
    decoShape: "ghost",
    gradient:
      "linear-gradient(135deg, color-mix(in srgb, var(--md-sys-color-tertiary) 24%, var(--md-sys-color-primary-container)) 0%, var(--md-sys-color-secondary-container) 100%)",
    badgeBg: "var(--md-sys-color-tertiary)",
    badgeColor: "var(--md-sys-color-on-tertiary)",
    decoColor: "color-mix(in srgb, var(--md-sys-color-tertiary) 16%, transparent)",
  },
};

export default function HomeCard() {
  const { standardFolders, navigateTo } = useNavigation();
  const { t } = usePreferences();

  const shortcuts = [
    { label: "Desktop", icon: "monitor", path: standardFolders?.desktop },
    { label: "Videos", icon: "video_library", path: standardFolders?.videos },
    { label: "Music", icon: "library_music", path: standardFolders?.music },
    { label: "Downloads", icon: "download", path: standardFolders?.downloads },
    { label: "Documents", icon: "picture_as_pdf", path: standardFolders?.documents },
    { label: "Pictures", icon: "image", path: standardFolders?.pictures },
  ].filter(
    (item): item is { label: string; icon: string; path: string } =>
      Boolean(item.path)
  );

  if (shortcuts.length === 0) return null;

  return (
    <Carousel
      // layout="center-aligned-hero"
      height={176}
      ariaLabel={t("Quick access")}
      items={shortcuts.map((item) => {
        const theme = SHORTCUT_THEMES[item.label] ?? SHORTCUT_THEMES.Desktop;
        return {
          id: item.path,
          label: t(item.label),
          alt: t(item.label),
          onClick: () => navigateTo(item.path),
          visual: (
            <div
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                background: theme.gradient,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingBottom: 18,
                overflow: "hidden",
              }}
            >
              <ExpressiveShape
                shape={theme.decoShape}
                size={132}
                fill={theme.decoColor}
                style={{
                  position: "absolute",
                  top: -28,
                  right: -28,
                  transform: "rotate(14deg)",
                  pointerEvents: "none",
                }}
              />
              <ShapeContainer
                shape={theme.shape}
                size={52}
                bg={theme.badgeBg}
                color={theme.badgeColor}
              >
                <Icon name={item.icon} size={26} filled />
              </ShapeContainer>
            </div>
          ),
        };
      })}
    />
  );
}
