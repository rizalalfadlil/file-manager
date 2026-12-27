import { Button, Icon, ScrollArea, Select, Tooltip } from "../expressive";
import { usePreferences } from "../../api/preferences";
import "./Settings.css";
import Showcase from "../../Showcase";
import { useState } from "react";

export default function Settings() {
    const {
        language,
        setLanguage,
        themeMode,
        setThemeMode,
        palette,
        setPalette,
        systemThemeMode,
        t,
    } = usePreferences();

    const languageOptions = [
        { value: "id", label: t("Indonesian") },
        { value: "en", label: t("English") },
    ];
    const palettes = [
        { value: "berry", label: t("Berry") },
        { value: "sage", label: t("Sage") },
        { value: "amber", label: t("Amber") },
        { value: "ocean", label: t("Ocean") },
        { value: "crimson", label: t("Crimson") },
        { value: "teal", label: t("Teal") },
        { value: "indigo", label: t("Indigo") },
        { value: "rose", label: t("Rose") },
    ] as const;
    const themeChoices = [
        ...palettes.map((item) => ({ ...item, mode: "light" as const })),
        ...palettes.map((item) => ({ ...item, mode: "dark" as const })),
    ];

    const isSystemSelected = themeMode === "system" && palette === "system";
    const [showComponentPreview, setShowComponentPreview] = useState(false);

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
                    <div className="flex items-start justify-between gap-4">
                        <h2 className="md-title-large">{t("Theme")}</h2>
                    </div>
                    <p className="md-body-medium opacity-70">
                        {t("Choose how the app looks")}
                    </p>
                    <div className="grid grid-cols-5 sm:grid-cols-9 gap-4 sm:gap-6 p-6 content-center" style={{ backgroundColor: "var(--md-sys-color-surface-container-high)", borderRadius: "var(--md-sys-shape-corner-large)" }}>
                        <Tooltip content={t("System")}>
                            <button
                                type="button"
                                className={`settings-theme-swatch settings-theme-swatch--system settings-theme-swatch--${systemThemeMode}${isSystemSelected ? " is-selected" : ""}`}
                                aria-label={t("System")}
                                aria-pressed={isSystemSelected}
                                title={t("System")}
                                onClick={() => {
                                    setPalette("system");
                                    setThemeMode("system");
                                }}
                            >
                                <Icon name="auto_awesome" filled={isSystemSelected} style={{color:(systemThemeMode === "dark" ? "white" : "black")}} />
                            </button>
                        </Tooltip>
                        {themeChoices.map((choice) => {
                            const selected =
                                palette === choice.value && themeMode === choice.mode;
                            const label = t("Theme: {palette} ({theme})", {
                                palette: choice.label,
                                theme: t(choice.mode === "light" ? "Light" : "Dark"),
                            });
                            return (
                                <Tooltip key={`${choice.mode}-${choice.value}`} content={`${choice.label} (${t(choice.mode === "light" ? "Light" : "Dark")})`}>
                                    <button
                                        type="button"
                                        className={`settings-theme-swatch settings-theme-swatch--${choice.value} settings-theme-swatch--${choice.mode}${selected ? " is-selected" : ""}`}
                                        aria-label={label}
                                        aria-pressed={selected}
                                        title={label}
                                        onClick={() => {
                                            setPalette(choice.value);
                                            setThemeMode(choice.mode);
                                        }}
                                    />
                                </Tooltip>
                            );
                        })}
                    </div>
                </section>
                <section>
                    <hr style={{ borderColor: "var(--md-sys-color-surface-container-high)" }} />
                    <div className="flex items-center justify-between"><h2 className="md-title-large my-4">{t("Component Preview")}</h2>
                        <Button onClick={() => setShowComponentPreview(!showComponentPreview)}>
                            {showComponentPreview ? t("Hide") : t("Show")}
                        </Button></div>
                    {showComponentPreview && (<Showcase />)}
                </section>
            </div>
        </ScrollArea>
    );
}
