import { useState } from "react";
import { Button, Icon, ScrollArea, Select } from "../expressive";
import { PaletteId, ThemeMode, usePreferences } from "../../api/preferences";
import {
  getSchemePreviewColors,
  PALETTE_SEEDS,
  SCHEME_VARIANTS,
} from "../../api/theme";
import Showcase from "../../Showcase";
import "./Settings.css";

const COLOR_CHOICES: { id: PaletteId; label: string; color?: string }[] = [
  { id: "system", label: "System" },
  { id: "berry", label: "Berry", color: PALETTE_SEEDS.berry },
  { id: "sage", label: "Sage", color: PALETTE_SEEDS.sage },
  { id: "amber", label: "Amber", color: PALETTE_SEEDS.amber },
  { id: "ocean", label: "Ocean", color: PALETTE_SEEDS.ocean },
  { id: "crimson", label: "Crimson", color: PALETTE_SEEDS.crimson },
  { id: "teal", label: "Teal", color: PALETTE_SEEDS.teal },
  { id: "indigo", label: "Indigo", color: PALETTE_SEEDS.indigo },
  { id: "rose", label: "Rose", color: PALETTE_SEEDS.rose },
];

export default function Settings() {
  const {
    language,
    setLanguage,
    themeMode,
    setThemeMode,
    palette,
    setPalette,
    schemeVariant,
    setSchemeVariant,
    systemThemeMode,
    systemAccentColor,
    t,
  } = usePreferences();

  const languageOptions = [
    { value: "id", label: t("Indonesian") },
    { value: "en", label: t("English") },
  ];

  const [showComponentPreview, setShowComponentPreview] = useState(false);

  const effectiveIsDark =
    themeMode === "dark" ||
    (themeMode === "system" && systemThemeMode === "dark");

  const activeSeedHex =
    palette === "system"
      ? systemAccentColor
      : (PALETTE_SEEDS[palette] ?? "#6750a4");

  const modeChoices: { mode: ThemeMode; label: string; circleClass: string }[] = [
    { mode: "system", label: t("System"), circleClass: "settings-swatch-circle--system-mode" },
    { mode: "light", label: t("Light"), circleClass: "settings-swatch-circle--light" },
    { mode: "dark", label: t("Dark"), circleClass: "settings-swatch-circle--dark" },
  ];

  return (
    <ScrollArea>
      <div className="settings-page flex flex-col gap-6 p-4 sm:p-8">
        <header>
          <h1 className="md-headline-small">{t("Settings")}</h1>
          <p className="md-body-medium opacity-70">
            {t("Apply language and appearance preferences")}
          </p>
        </header>
        <hr style={{ borderColor: "var(--md-sys-color-surface-container-high)" }} />

        <section className="flex flex-col gap-3">
          <div>
            <h2 className="md-title-large">{t("Language")}</h2>
            <p className="md-body-medium opacity-70">
              {t("Choose the app display language")}
            </p>
          </div>
          <Select
            label={t("Language")}
            options={languageOptions}
            value={language}
            onChange={(value) => {
              if (value === "id" || value === "en") setLanguage(value);
            }}
            leadingIcon="translate"
            variant="outlined"
            className="max-w-sm"
          />
        </section>

        <section className="flex flex-col gap-3">
          <div>
            <h2 className="md-title-large">{t("Theme")}</h2>
            <p className="md-body-medium opacity-70">
              {t("Choose how the app looks")}
            </p>
          </div>

          <div className="settings-theme-layout">
            {/* Left column: Top Mode selector + Bottom Seed Color grid */}
            <div className="settings-theme-left">
              <div className="settings-theme-panel">
                <div className="settings-mode-row">
                  {modeChoices.map((item) => {
                    const selected = themeMode === item.mode;
                    return (
                      <button
                        key={item.mode}
                        type="button"
                        className={`settings-swatch-item ${selected ? "is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => setThemeMode(item.mode)}
                      >
                        <span className={`settings-swatch-circle ${item.circleClass}`} />
                        <span className="md-label-medium">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="settings-theme-panel grow">
                <ScrollArea maxHeight={230} alwaysShowScrollbar>
                  <div className="settings-color-grid">
                    {COLOR_CHOICES.map((choice) => {
                      const selected = palette === choice.id;
                      const isSystem = choice.id === "system";
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          className={`settings-swatch-item ${selected ? "is-selected" : ""}`}
                          aria-pressed={selected}
                          onClick={() => setPalette(choice.id)}
                        >
                          <span
                            className="settings-swatch-circle"
                            style={{
                              backgroundColor: isSystem
                                ? systemAccentColor
                                : choice.color,
                              color: "#ffffff",
                            }}
                          >
                            {isSystem && (
                              <Icon name="auto_awesome" size={24} filled />
                            )}
                          </span>
                          <span className="md-label-medium">
                            {t(choice.label)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>
            </div>

            {/* Right column: Palette Variant list */}
            <div className="settings-theme-panel flex flex-col">
              <ScrollArea maxHeight={372} alwaysShowScrollbar>
                <div className="settings-variant-list">
                  {SCHEME_VARIANTS.map((variant) => {
                    const selected = schemeVariant === variant.value;
                    const preview = getSchemePreviewColors(
                      activeSeedHex,
                      effectiveIsDark,
                      variant.value
                    );
                    return (
                      <button
                        key={variant.value}
                        type="button"
                        className={`settings-variant-row ${selected ? "is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => setSchemeVariant(variant.value)}
                      >
                        <span
                          className="settings-variant-circle"
                          style={{
                            background: `conic-gradient(from -45deg, ${preview.primary} 0deg 160deg, ${preview.tertiary} 160deg 260deg, ${preview.secondary} 260deg 360deg)`,
                          }}
                        />
                        <span className="md-body-medium font-medium flex-1 truncate">
                          {t(variant.label)}
                        </span>
                        {selected && (
                          <Icon name="check" size={18} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          </div>
        </section>

        <section>
          <hr style={{ borderColor: "var(--md-sys-color-surface-container-high)" }} />
          <div className="flex items-center justify-between">
            <h2 className="md-title-large my-4">{t("Component Preview")}</h2>
            <Button onClick={() => setShowComponentPreview(!showComponentPreview)}>
              {showComponentPreview ? t("Hide") : t("Show")}
            </Button>
          </div>
          {showComponentPreview && <Showcase />}
        </section>
      </div>
    </ScrollArea>
  );
}
