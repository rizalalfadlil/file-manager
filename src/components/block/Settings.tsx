import { Button, ButtonGroup, Tooltip } from "../expressive";
import { usePreferences } from "../../api/preferences";
import "./Settings.css";

export default function Settings() {
    const {
        language,
        setLanguage,
        themeMode,
        setThemeMode,
        palette,
        setPalette,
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
    ] as const;
    const themeChoices = [
        ...palettes.map((item) => ({ ...item, mode: "light" as const })),
        ...palettes.map((item) => ({ ...item, mode: "dark" as const })),
    ];

    return (
        <div className="settings-page flex flex-col gap-6 overflow-y-auto p-4 sm:p-8">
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
                <ButtonGroup
                    options={languageOptions}
                    value={language}
                    onChange={(value) => {
                        if (value === "id" || value === "en") setLanguage(value);
                    }}
                />
            </section>

            <section className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-4">
                    <h2 className="md-title-large">{t("Theme")}</h2>
                    <Button
                        icon="computer"
                        variant={themeMode === "system" ? "filled" : "text"}
                        aria-pressed={themeMode === "system"}
                        onClick={() => setThemeMode("system")}
                    >
                        {t("System")}
                    </Button>
                </div>
                <p className="md-body-medium opacity-70">
                    {t("Choose how the app looks")}
                </p>
                <div className="grid grid-cols-8 gap-8 p-8 content-center" style={{ backgroundColor: "var(--md-sys-color-surface-container-high)", borderRadius:"var(--md-sys-shape-corner-large)" }}>
                    {themeChoices.map((choice) => {
                        const selected =
                            palette === choice.value && themeMode === choice.mode;
                        const label = t("Theme: {palette} ({theme})", {
                            palette: choice.label,
                            theme: t(choice.mode === "light" ? "Light" : "Dark"),
                        });
                        return (
                            <Tooltip content={`${choice.label} ${choice.mode}`}>
                                <button
                                    key={`${choice.mode}-${choice.value}`}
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
        </div>
    );
}
