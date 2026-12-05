import { useEffect, useState } from "react";
import "./Showcase.css";
import {
  Badge,
  Button,
  ButtonGroup,
  Card,
  CardBody,
  Chip,
  CircularProgress,
  EXPRESSIVE_SHAPES,
  ExpressiveShapeName,
  FAB,
  Icon,
  LinearProgress,
  LoadingIndicator,
  ShapeContainer,
  Slider,
  SplitButton,
  Switch,
  TextField,
} from "./components/expressive";

type PaletteId = "berry" | "sage" | "amber" | "ocean";

const PALETTE_OPTIONS: { value: PaletteId; label: string; icon: string }[] = [
  { value: "berry", label: "Berry", icon: "palette" },
  { value: "sage", label: "Sage", icon: "eco" },
  { value: "amber", label: "Amber", icon: "wb_sunny" },
  { value: "ocean", label: "Ocean", icon: "water_drop" },
];

const COLOR_TOKENS = [
  {
    name: "Primary",
    token: "--md-sys-color-primary",
    onToken: "--md-sys-color-on-primary",
  },
  {
    name: "Primary Container",
    token: "--md-sys-color-primary-container",
    onToken: "--md-sys-color-on-primary-container",
  },
  {
    name: "Secondary",
    token: "--md-sys-color-secondary",
    onToken: "--md-sys-color-on-secondary",
  },
  {
    name: "Secondary Container",
    token: "--md-sys-color-secondary-container",
    onToken: "--md-sys-color-on-secondary-container",
  },
  {
    name: "Tertiary",
    token: "--md-sys-color-tertiary",
    onToken: "--md-sys-color-on-tertiary",
  },
  {
    name: "Tertiary Container",
    token: "--md-sys-color-tertiary-container",
    onToken: "--md-sys-color-on-tertiary-container",
  },
  {
    name: "Error",
    token: "--md-sys-color-error",
    onToken: "--md-sys-color-on-error",
  },
  {
    name: "Surface Lowest",
    token: "--md-sys-color-surface-container-lowest",
    onToken: "--md-sys-color-on-surface",
  },
  {
    name: "Surface Container",
    token: "--md-sys-color-surface-container",
    onToken: "--md-sys-color-on-surface",
  },
  {
    name: "Surface Highest",
    token: "--md-sys-color-surface-container-highest",
    onToken: "--md-sys-color-on-surface",
  },
];

const SHAPE_ICONS: Record<ExpressiveShapeName, string> = {
  squircle: "apps",
  "cookie-4": "auto_awesome",
  "cookie-6": "stars",
  "cookie-9": "verified",
  "cookie-12": "brightness_7",
  ghost: "sentiment_very_satisfied",
  "soft-burst": "bolt",
  flower: "local_florist",
  arch: "door_front",
  slanted: "layers",
  gem: "diamond",
  bun: "cloud",
};

const SAMPLE_ICONS = [
  "folder",
  "folder_open",
  "description",
  "image",
  "movie",
  "music_note",
  "cloud_upload",
  "download",
  "search",
  "settings",
  "star",
  "favorite",
  "auto_awesome",
  "palette",
  "bolt",
  "tune",
  "share",
  "delete",
];

function Showcase() {
  const [darkMode, setDarkMode] = useState(false);
  const [palette, setPalette] = useState<PaletteId>("berry");
  const [selectedFilters, setSelectedFilters] = useState<string[]>([
    "Material 3",
    "Spring Motion",
  ]);
  const [inputTags, setInputTags] = useState<string[]>([
    "Expressive UI",
    "Tauri v2",
    "SVG Shapes",
  ]);
  const [switchOn, setSwitchOn] = useState(true);
  const [sliderVal, setSliderVal] = useState(68);
  const [activeToolbar, setActiveToolbar] = useState("home");
  const [filledIcons, setFilledIcons] = useState(false);
  const [activeShape, setActiveShape] = useState<ExpressiveShapeName>("cookie-9");

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", darkMode ? "dark" : "light");
    root.setAttribute("data-palette", palette);
  }, [darkMode, palette]);

  const toggleFilter = (item: string) => {
    setSelectedFilters((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  return (
    <div className="showcase-page">
      {/* Sticky Floating Topbar */}
      <header className="showcase-topbar">
        <div className="showcase-brand">
          <ShapeContainer
            shape={activeShape}
            size={40}
            bg="var(--md-sys-color-primary)"
            color="var(--md-sys-color-on-primary)"
          >
            <Icon name="auto_awesome" size={20} filled />
          </ShapeContainer>
          <div>
            <div className="md-title-medium">Material 3 Expressive</div>
            <div
              className="md-body-small"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Design System & Component Kit
            </div>
          </div>
        </div>

        <div className="showcase-topbar__controls">
          <ButtonGroup
            options={PALETTE_OPTIONS}
            value={palette}
            onChange={(val) => setPalette(val as PaletteId)}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name={darkMode ? "dark_mode" : "light_mode"} size={20} />
            <Switch
              checked={darkMode}
              onChange={setDarkMode}
              label="Toggle dark mode"
            />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="showcase-hero">
        <div className="showcase-hero__content">
          <div className="showcase-row">
            <Badge tone="primary">M3 Expressive</Badge>
            <Badge tone="tertiary">CSS Variables + SVG Shapes</Badge>
          </div>
          <h1 className="md-display-medium" style={{ margin: 0 }}>
            Expressive UI Starter Kit
          </h1>
          <p className="md-body-large" style={{ margin: 0, opacity: 0.9 }}>
            Fondasi komponen Material 3 Expressive lengkap dengan variabel warna
            dinamis, animasi spring morphing, bentuk SVG organik (cookie, ghost,
            squircle), dan ikon lokal Material Symbols Rounded.
          </p>
          <div className="showcase-row" style={{ marginTop: 6 }}>
            <Button variant="filled" size="md" icon="rocket_launch">
              Mulai Eksplorasi
            </Button>
            <Button
              variant="tonal"
              size="md"
              shape="square"
              icon="palette"
              onClick={() =>
                setPalette((p) =>
                  p === "berry"
                    ? "sage"
                    : p === "sage"
                    ? "amber"
                    : p === "amber"
                    ? "ocean"
                    : "berry"
                )
              }
            >
              Ganti Tema Warna
            </Button>
          </div>
        </div>

        <div className="showcase-hero__shapes">
          <LoadingIndicator size={56} contained />
          <ShapeContainer
            shape="ghost"
            size={84}
            bg="var(--md-sys-color-tertiary)"
            color="var(--md-sys-color-on-tertiary)"
          >
            <Icon name="sentiment_very_satisfied" size={34} filled />
          </ShapeContainer>
          <ShapeContainer
            shape="cookie-9"
            size={84}
            bg="var(--md-sys-color-surface)"
            color="var(--md-sys-color-primary)"
          >
            <Icon name="bolt" size={34} filled />
          </ShapeContainer>
        </div>
      </section>

      {/* 1. Color Variables */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            1. Variabel CSS Warna (Design Tokens)
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Palette aktif: <strong>{palette}</strong> ({darkMode ? "Dark" : "Light"})
          </span>
        </div>

        <div className="showcase-grid-colors">
          {COLOR_TOKENS.map((c) => (
            <div key={c.token} className="color-swatch">
              <div
                className="color-swatch__preview"
                style={{
                  backgroundColor: `var(${c.token})`,
                  color: `var(${c.onToken})`,
                }}
              >
                <span>{c.name}</span>
              </div>
              <div className="color-swatch__meta">{c.token}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Material Expressive SVG Shapes */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            2. Bentuk SVG Material Expressive
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Klik bentuk untuk menerapkannya ke ikon header
          </span>
        </div>

        <div className="showcase-grid-shapes">
          {EXPRESSIVE_SHAPES.map((s) => {
            const isSelected = activeShape === s.name;
            return (
              <button
                key={s.name}
                type="button"
                className="shape-tile"
                onClick={() => setActiveShape(s.name)}
                style={{
                  borderColor: isSelected
                    ? "var(--md-sys-color-primary)"
                    : undefined,
                }}
              >
                <ShapeContainer
                  shape={s.name}
                  size={68}
                  bg={
                    isSelected
                      ? "var(--md-sys-color-primary)"
                      : "var(--md-sys-color-primary-container)"
                  }
                  color={
                    isSelected
                      ? "var(--md-sys-color-on-primary)"
                      : "var(--md-sys-color-on-primary-container)"
                  }
                >
                  <Icon name={SHAPE_ICONS[s.name]} size={26} filled={isSelected} />
                </ShapeContainer>
                <span className="md-label-medium">{s.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Buttons, Split Buttons & FAB */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            3. Buttons, Split Button & FAB
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Tekan tombol untuk melihat efek shape morphing
          </span>
        </div>

        <div className="showcase-row">
          <Button variant="filled" icon="add">
            Filled
          </Button>
          <Button variant="tonal" icon="edit">
            Tonal
          </Button>
          <Button variant="elevated" icon="star">
            Elevated
          </Button>
          <Button variant="outlined" icon="share">
            Outlined
          </Button>
          <Button variant="text" icon="arrow_forward" trailingIcon="open_in_new">
            Text Button
          </Button>
          <Button variant="filled" disabled>
            Disabled
          </Button>
        </div>

        <div className="showcase-row">
          <Button variant="filled" size="xs" shape="square">
            XS Square
          </Button>
          <Button variant="tonal" size="sm" shape="round">
            SM Round
          </Button>
          <Button variant="filled" size="md" shape="square" icon="auto_awesome">
            MD Square
          </Button>
          <Button variant="tonal" size="lg" shape="round" icon="bolt">
            LG Expressive
          </Button>
          <SplitButton
            label="Simpan File"
            icon="save"
            variant="filled"
            size="md"
          />
        </div>

        <div className="showcase-row" style={{ paddingTop: 6 }}>
          <FAB icon="add" size="sm" tone="secondary" aria-label="Small FAB" />
          <FAB icon="edit" size="md" tone="primary" aria-label="Medium FAB" />
          <FAB icon="auto_awesome" size="lg" tone="tertiary" aria-label="Large FAB" />
          <FAB icon="upload" label="Upload File" tone="vibrant" />
        </div>
      </section>

      {/* 4. Cards */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            4. Expressive Cards
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Elevated, Filled, Outlined, dan Expressive Gradient
          </span>
        </div>

        <div className="showcase-grid-cards">
          <Card variant="elevated" interactive>
            <CardBody>
              <div className="showcase-row" style={{ justifyContent: "space-between" }}>
                <ShapeContainer
                  shape="squircle"
                  size={48}
                  bg="var(--md-sys-color-primary-container)"
                  color="var(--md-sys-color-on-primary-container)"
                >
                  <Icon name="folder_open" size={24} filled />
                </ShapeContainer>
                <Badge tone="primary">12 File</Badge>
              </div>
              <h3 className="md-title-large" style={{ margin: "14px 0 6px" }}>
                Elevated Card
              </h3>
              <p
                className="md-body-medium"
                style={{ margin: 0, color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Memiliki elevasi halus dengan sudut ekstra besar dan efek angkat
                saat disentuh.
              </p>
            </CardBody>
          </Card>

          <Card variant="filled" interactive>
            <CardBody>
              <div className="showcase-row" style={{ justifyContent: "space-between" }}>
                <ShapeContainer
                  shape="cookie-6"
                  size={48}
                  bg="var(--md-sys-color-secondary-container)"
                  color="var(--md-sys-color-on-secondary-container)"
                >
                  <Icon name="music_note" size={24} filled />
                </ShapeContainer>
                <Badge tone="tertiary">Audio</Badge>
              </div>
              <h3 className="md-title-large" style={{ margin: "14px 0 6px" }}>
                Filled Card
              </h3>
              <p
                className="md-body-medium"
                style={{ margin: 0, color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Menggunakan surface-container-highest untuk kontras yang tegas
                tanpa garis tepi.
              </p>
            </CardBody>
          </Card>

          <Card variant="outlined" interactive>
            <CardBody>
              <div className="showcase-row" style={{ justifyContent: "space-between" }}>
                <ShapeContainer
                  shape="flower"
                  size={48}
                  bg="var(--md-sys-color-tertiary-container)"
                  color="var(--md-sys-color-on-tertiary-container)"
                >
                  <Icon name="image" size={24} filled />
                </ShapeContainer>
                <Badge>Baru</Badge>
              </div>
              <h3 className="md-title-large" style={{ margin: "14px 0 6px" }}>
                Outlined Card
              </h3>
              <p
                className="md-body-medium"
                style={{ margin: 0, color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Tampilan bersih dengan outline-variant yang cocok untuk daftar
                item terstruktur.
              </p>
            </CardBody>
          </Card>

          <Card variant="expressive" interactive>
            <CardBody>
              <div className="showcase-row" style={{ justifyContent: "space-between" }}>
                <ShapeContainer
                  shape="soft-burst"
                  size={48}
                  bg="var(--md-sys-color-primary)"
                  color="var(--md-sys-color-on-primary)"
                >
                  <Icon name="auto_awesome" size={24} filled />
                </ShapeContainer>
                <Button variant="filled" size="xs" icon="arrow_forward">
                  Buka
                </Button>
              </div>
              <h3 className="md-title-large" style={{ margin: "14px 0 6px" }}>
                Expressive Card
              </h3>
              <p
                className="md-body-medium"
                style={{ margin: 0, color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Gradien tonal lembut untuk menyoroti fitur utama atau ringkasan
                penting.
              </p>
            </CardBody>
          </Card>
        </div>
      </section>

      {/* 5. Chips */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            5. Chips (Assist, Filter, Input, Suggestion)
          </h2>
        </div>

        <div className="showcase-row">
          <Chip label="Assist Chip" icon="calendar_today" elevated />
          {["Material 3", "Spring Motion", "SVG Cookie", "Dark Mode"].map((f) => (
            <Chip
              key={f}
              label={f}
              variant="filter"
              selected={selectedFilters.includes(f)}
              onClick={() => toggleFilter(f)}
            />
          ))}
        </div>

        <div className="showcase-row">
          {inputTags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              variant="input"
              icon="tag"
              selected
              onRemove={() =>
                setInputTags((prev) => prev.filter((t) => t !== tag))
              }
            />
          ))}
          {inputTags.length < 3 && (
            <Chip
              label="Reset Tags"
              variant="suggestion"
              icon="refresh"
              onClick={() =>
                setInputTags(["Expressive UI", "Tauri v2", "SVG Shapes"])
              }
            />
          )}
        </div>
      </section>

      {/* 6. Controls, Inputs & Floating Toolbar */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            6. Input, Kontrol & Floating Toolbar
          </h2>
        </div>

        <div className="showcase-grid-controls">
          <TextField
            label="Outlined TextField"
            variant="outlined"
            leadingIcon="search"
            placeholder="Cari file atau komponen..."
            supportingText="Mendukung ikon depan & belakang"
          />
          <TextField
            label="Filled TextField"
            variant="filled"
            leadingIcon="folder"
            trailingIcon="check_circle"
            defaultValue="Material Expressive"
            supportingText="Sudut atas membulat khas M3"
          />
        </div>

        <div
          className="showcase-row"
          style={{ justifyContent: "space-between", paddingTop: 6 }}
        >
          <div className="showcase-row" style={{ flex: "1 1 260px" }}>
            <span className="md-label-large">Expressive Switch:</span>
            <Switch checked={switchOn} onChange={setSwitchOn} label="Demo switch" />
            <span className="md-body-medium">
              {switchOn ? "Aktif" : "Nonaktif"}
            </span>
          </div>

          <div style={{ flex: "2 1 320px" }}>
            <Slider
              value={sliderVal}
              onChange={setSliderVal}
              label="Expressive Slider"
            />
          </div>
        </div>

        <div
          className="showcase-row"
          style={{ justifyContent: "space-between", paddingTop: 10 }}
        >
          <div className="md-floating-toolbar">
            {[
              { id: "home", label: "Beranda", icon: "home" },
              { id: "files", label: "File", icon: "folder" },
              { id: "shapes", label: "Shapes", icon: "interests" },
              { id: "settings", label: "Setelan", icon: "settings" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`md-floating-toolbar__item ${
                  activeToolbar === item.id ? "is-active" : ""
                }`}
                onClick={() => setActiveToolbar(item.id)}
              >
                <Icon
                  name={item.icon}
                  size={20}
                  filled={activeToolbar === item.id}
                />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="showcase-row">
            <LoadingIndicator size={40} />
            <LoadingIndicator size={40} contained />
          </div>
        </div>
      </section>

      {/* 7. Progress Indicators (Flat & Wavy) */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            7. Progress Indicator (Flat &amp; Wavy)
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Geser slider di atas ({sliderVal}%) untuk mengubah progres deterministik
          </span>
        </div>

        <div className="showcase-grid-controls">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="md-label-large">Linear Flat (Determinate &amp; Indeterminate)</span>
            <LinearProgress value={sliderVal} variant="flat" />
            <LinearProgress variant="flat" />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="md-label-large">Linear Wavy (Determinate &amp; Indeterminate)</span>
            <LinearProgress value={sliderVal} variant="wavy" />
            <LinearProgress variant="wavy" />
          </div>
        </div>

        <div className="showcase-row" style={{ gap: 28, paddingTop: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <CircularProgress value={sliderVal} variant="flat" size={64} showValue />
            <span className="md-label-medium">Circular Flat</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <CircularProgress variant="flat" size={56} />
            <span className="md-label-medium">Flat Indeterminate</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <CircularProgress value={sliderVal} variant="wavy" size={68} showValue />
            <span className="md-label-medium">Circular Wavy</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <CircularProgress variant="wavy" size={64} />
            <span className="md-label-medium">Wavy Indeterminate</span>
          </div>
        </div>
      </section>

      {/* 8. Material Symbols Icons */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            8. Ikon Material Symbols Rounded (Offline Ready)
          </h2>
          <div className="showcase-row">
            <span className="md-label-medium">Mode Filled:</span>
            <Switch
              checked={filledIcons}
              onChange={setFilledIcons}
              label="Toggle filled icons"
            />
          </div>
        </div>

        <div className="showcase-grid-icons">
          {SAMPLE_ICONS.map((iconName) => (
            <div key={iconName} className="icon-tile">
              <Icon name={iconName} size={28} filled={filledIcons} />
              <span className="icon-tile__name">{iconName}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Showcase;
