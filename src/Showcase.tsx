import { useEffect, useState } from "react";
import "./Showcase.css";
import {
  AnchorRect,
  Badge,
  Button,
  ButtonGroup,
  Carousel,
  Card,
  CardBody,
  Chip,
  CircularProgress,
  ContextMenu,
  Dialog,
  DialogOriginRect,
  EXPRESSIVE_SHAPES,
  ExpressiveShapeName,
  FAB,
  FloatingToolbar,
  Icon,
  LinearProgress,
  LoadingIndicator,
  Menu,
  MenuPlacement,
  ProgressSnackbar,
  ScrollArea,
  Select,
  ShapeContainer,
  Slider,
  Snackbar,
  SplitButton,
  Switch,
  TextField,
  Tooltip,
} from "./components/expressive";
import type {
  CarouselLayout,
  SelectOption,
} from "./components/expressive";
import { PaletteId, usePreferences } from "./api/preferences";

const PALETTE_OPTIONS: { value: PaletteId; label: string; icon: string }[] = [
  { value: "berry", label: "Berry", icon: "palette" },
  { value: "sage", label: "Sage", icon: "eco" },
  { value: "amber", label: "Amber", icon: "wb_sunny" },
  { value: "ocean", label: "Ocean", icon: "water_drop" },
];

const SELECT_OPTIONS: SelectOption[] = [
  {
    value: "expressive",
    label: "Material 3 Expressive",
    description: "Spring motion & SVG shapes",
    icon: "auto_awesome",
  },
  {
    value: "tauri",
    label: "Tauri v2 Desktop",
    description: "Rust core dengan webview UI",
    icon: "terminal",
  },
  {
    value: "shapes",
    label: "SVG Shape Engine",
    description: "Cookie, ghost & squircle",
    icon: "interests",
  },
  {
    value: "icons",
    label: "Offline Symbols",
    description: "Material Symbols Rounded lokal",
    icon: "cloud_off",
  },
  {
    value: "palette",
    label: "Dynamic Palettes",
    description: "Berry, sage, amber & ocean",
    icon: "palette",
  },
  {
    value: "beta",
    label: "Beta Channel",
    description: "Experimental APIs",
    icon: "science",
    disabled: true,
  },
];

const CAROUSEL_LAYOUTS: { value: CarouselLayout; label: string }[] = [
  { value: "multi-browse", label: "Multi-browse" },
  { value: "hero", label: "Hero" },
  { value: "center-aligned-hero", label: "Center-aligned hero" },
  { value: "uncontained", label: "Uncontained" },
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
  "ghost-ish": "sentiment_very_satisfied",
  "soft-burst": "bolt",
  flower: "local_florist",
  arch: "door_front",
  fan: "pie_chart",
  slanted: "layers",
  gem: "diamond",
  bun: "cloud",
  circle: "circle",
  square: "square",
  triangle: "triangle_circle",
  arrow: "arrow_upward",
  diamond: "diamond",
  clamshell: "backlight_high",
  pentagon: "pentagon",
  "very-sunny": "sunny",
  sunny: "sunny",
  "cookie-7": "cookie",
  "clover-4": "camera",
  "clover-8": "cake",
  burst: "ac_unit",
  boom: "explosion",
  "soft-boom": "brightness_5",
  puffy: "logout",
  "puffy-diamond": "add_ad",
  "pixel-circle": "robot",
  "pixel-triangle": "robot_2",
  semicircle: "moon_stars",
  oval: "watch_button",
  pill: "pill",
  heart: "bookmark"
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

function Showcase({close} : {close?: () => void}) {
  const { themeMode, setThemeMode, palette, setPalette, t } = usePreferences();
  const darkMode = themeMode === "dark";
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
  const [outlinedSelectValue, setOutlinedSelectValue] = useState("expressive");
  const [filledSelectValue, setFilledSelectValue] = useState("shapes");
  const [activeToolbar, setActiveToolbar] = useState("home");
  const [filledIcons, setFilledIcons] = useState(false);
  const [activeShape, setActiveShape] = useState<ExpressiveShapeName>("cookie-9");
  const [carouselLayout, setCarouselLayout] =
    useState<CarouselLayout>("multi-browse");

  // Floating elements state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogOrigin, setDialogOrigin] = useState<DialogOriginRect | null>(null);
  const [dialogTitle, setDialogTitle] = useState("Konfirmasi Expressive");
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    icon?: string;
    actionLabel?: string;
  }>({ open: false, message: "" });
  const [contextMenu, setContextMenu] = useState<{
    open: boolean;
    x: number;
    y: number;
  }>({ open: false, x: 0, y: 0 });
  const [anchoredMenu, setAnchoredMenu] = useState<{
    open: boolean;
    rect: AnchorRect | null;
    placement: MenuPlacement;
  }>({ open: false, rect: null, placement: "bottom-start" });
  const [progressSnack, setProgressSnack] = useState<{
    open: boolean;
    progress?: number;
  }>({ open: false, progress: 0 });
  const [showBottomToolbar, setShowBottomToolbar] = useState(false);
  const [toolbarAction, setToolbarAction] = useState("comment");

  useEffect(() => {
    if (!progressSnack.open || progressSnack.progress === undefined) return;
    if (progressSnack.progress >= 100) return;
    const timer = window.setInterval(() => {
      setProgressSnack((prev) => {
        if (!prev.open || prev.progress === undefined) return prev;
        const next = Math.min(100, prev.progress + 4);
        return { ...prev, progress: next };
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [progressSnack.open, progressSnack.progress]);

  const openAnchoredMenu = (
    e: React.MouseEvent<HTMLElement>,
    placement: MenuPlacement
  ) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAnchoredMenu({
      open: true,
      rect: {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      },
      placement,
    });
  };

  const openDialogFrom = (
    e: React.MouseEvent<HTMLElement>,
    title: string
  ) => {
    const r = e.currentTarget.getBoundingClientRect();
    setDialogOrigin({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    });
    setDialogTitle(title);
    setDialogOpen(true);
  };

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
            options={PALETTE_OPTIONS.map((option) => ({
              ...option,
              label: t(option.label),
            }))}
            value={palette}
            onChange={(val) => {
              if (val === "berry" || val === "sage" || val === "amber" || val === "ocean") {
                setPalette(val);
              }
            }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name={darkMode ? "dark_mode" : "light_mode"} size={20} />
            <Switch
              checked={darkMode}
              onChange={(checked) => setThemeMode(checked ? "dark" : "light")}
              label={t("Toggle dark mode")}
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
            <Button variant="filled" size="md" icon="rocket_launch" onClick={close}>
              Mulai Eksplorasi
            </Button>
            <Button
              variant="tonal"
              size="md"
              shape="square"
              icon="palette"
              onClick={() =>
                setPalette(
                  palette === "berry"
                    ? "sage"
                    : palette === "sage"
                      ? "amber"
                      : palette === "amber"
                        ? "ocean"
                        : "berry",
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
            {t("Active palette: {palette} ({theme})", {
              palette: t(palette[0].toUpperCase() + palette.slice(1)),
              theme: t(darkMode ? "Dark" : "Light"),
            })}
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
            2.  {EXPRESSIVE_SHAPES.length} Bentuk SVG Material Expressive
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

      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            Material 3 Carousel
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            4 layout resmi M3 (Multi-browse, Hero, Center-aligned hero, Uncontained) dengan keyline width-morphing
          </span>
        </div>
        <div className="showcase-carousel-options">
          <ButtonGroup
            options={CAROUSEL_LAYOUTS}
            value={carouselLayout}
            onChange={(value) => setCarouselLayout(value as CarouselLayout)}
          />
        </div>
        <Carousel
          ariaLabel="Material 3 featured content"
          layout={carouselLayout}
          height={264}
          items={[
            {
              id: "garden",
              label: "Quiet garden",
              alt: "Illustration of a green garden",
              visual: (
                <div className="showcase-carousel-art showcase-carousel-art--garden">
                  <Icon name="local_florist" size={100} filled />
                  <span className="showcase-carousel-art__orb" />
                </div>
              ),
            },
            {
              id: "sunset",
              label: "Evening glow",
              alt: "Illustration of a warm sunset",
              visual: (
                <div className="showcase-carousel-art showcase-carousel-art--sunset">
                  <Icon name="wb_twilight" size={104} filled />
                  <span className="showcase-carousel-art__horizon" />
                </div>
              ),
            },
            {
              id: "ocean",
              label: "Blue horizon",
              alt: "Illustration of a blue ocean",
              visual: (
                <div className="showcase-carousel-art showcase-carousel-art--ocean">
                  <Icon name="water" size={112} filled />
                  <span className="showcase-carousel-art__orb" />
                </div>
              ),
            },
            {
              id: "studio",
              label: "Creative studio",
              alt: "Illustration of a creative studio",
              visual: (
                <div className="showcase-carousel-art showcase-carousel-art--studio">
                  <Icon name="palette" size={100} filled />
                  <span className="showcase-carousel-art__orb" />
                </div>
              ),
            },
            {
              id: "forest",
              label: "Morning mist",
              alt: "Illustration of a calm forest",
              visual: (
                <div className="showcase-carousel-art showcase-carousel-art--garden">
                  <Icon name="park" size={100} filled />
                  <span className="showcase-carousel-art__orb" />
                </div>
              ),
            },
          ]}
        />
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
          <Select
            label="Outlined Select"
            variant="outlined"
            leadingIcon="search"
            options={SELECT_OPTIONS}
            value={outlinedSelectValue}
            onChange={(value) => setOutlinedSelectValue(value)}
            placeholder="Pilih fitur..."
            supportingText="Keyboard navigation & ikon SVG"
          />
          <Select
            label="Filled Select"
            variant="filled"
            options={SELECT_OPTIONS}
            value={filledSelectValue}
            onChange={(value) => setFilledSelectValue(value)}
            placeholder="Pilih fitur..."
            supportingText="Menu portal dengan scroll area"
            menuWidth={340}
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
          <FloatingToolbar
            variant="standard"
            items={[
              {
                id: "home",
                label: "Beranda",
                icon: "home",
                active: activeToolbar === "home",
                onClick: () => setActiveToolbar("home"),
              },
              {
                id: "files",
                label: "File",
                icon: "folder",
                active: activeToolbar === "files",
                onClick: () => setActiveToolbar("files"),
              },
              {
                id: "shapes",
                label: "Shapes",
                icon: "interests",
                active: activeToolbar === "shapes",
                onClick: () => setActiveToolbar("shapes"),
              },
              {
                id: "settings",
                label: "Setelan",
                icon: "settings",
                active: activeToolbar === "settings",
                onClick: () => setActiveToolbar("settings"),
              },
            ]}
          />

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

      {/* 9. Floating Elements (Dialog, Snackbar, Tooltip & Context Menu) */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            9. Elemen Mengambang (Dialog, Snackbar, Tooltip &amp; Context Menu)
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Animasi spring dari elemen pemicu menggunakan Motion
          </span>
        </div>

        {/* Dialog Triggers */}
        <div className="showcase-row" style={{ justifyContent: "space-between" }}>
          <Button
            variant="filled"
            icon="open_in_new"
            onClick={(e) => openDialogFrom(e, "Dialog dari Kiri")}
          >
            Dialog (Dari Kiri)
          </Button>
          <Button
            variant="tonal"
            icon="auto_awesome"
            shape="square"
            onClick={(e) => openDialogFrom(e, "Dialog dari Tengah")}
          >
            Dialog (Dari Tengah)
          </Button>
          <Button
            variant="outlined"
            icon="delete_sweep"
            onClick={(e) => openDialogFrom(e, "Hapus File?")}
          >
            Dialog (Dari Kanan)
          </Button>
        </div>

        {/* Snackbar & Tooltip Row */}
        <div className="showcase-row" style={{ paddingTop: 6 }}>
          <Button
            variant="elevated"
            icon="notifications"
            onClick={() =>
              setSnackbar({
                open: true,
                message: "File berhasil dipindahkan ke folder Proyek.",
                icon: "check_circle",
                actionLabel: "Urungkan",
              })
            }
          >
            Tampilkan Snackbar
          </Button>

          <Button
            variant="filled"
            icon="cloud_upload"
            onClick={() => setProgressSnack({ open: true, progress: 0 })}
          >
            Progress Snackbar (0→100%)
          </Button>

          <Button
            variant="tonal"
            icon="sync"
            onClick={() => setProgressSnack({ open: true, progress: undefined })}
          >
            Progress Indeterminate
          </Button>

          <Tooltip content="Plain Tooltip Expressive" placement="top">
            <Button variant="tonal" size="sm" icon="info">
              Hover / Focus (Top)
            </Button>
          </Tooltip>

          <Tooltip
            content="Rich Tooltip"
            supportingText="Menampilkan informasi tambahan dengan gaya kartu Material 3 Expressive."
            placement="bottom"
          >
            <Button variant="outlined" size="sm" icon="help">
              Rich Tooltip (Bottom)
            </Button>
          </Tooltip>
        </div>

        {/* Anchored Menu Triggers (Top / Bottom / Left / Right) */}
        <div className="showcase-row" style={{ paddingTop: 6 }}>
          <span className="md-label-large">Anchored Menu:</span>
          <Button
            variant="outlined"
            size="sm"
            trailingIcon="arrow_drop_down"
            onClick={(e) => openAnchoredMenu(e, "bottom-start")}
          >
            Menu Bawah
          </Button>
          <Button
            variant="outlined"
            size="sm"
            trailingIcon="arrow_drop_up"
            onClick={(e) => openAnchoredMenu(e, "top-start")}
          >
            Menu Atas
          </Button>
          <Button
            variant="outlined"
            size="sm"
            trailingIcon="arrow_right"
            onClick={(e) => openAnchoredMenu(e, "right-start")}
          >
            Menu Kanan
          </Button>
          <Button
            variant="outlined"
            size="sm"
            icon="arrow_left"
            onClick={(e) => openAnchoredMenu(e, "left-start")}
          >
            Menu Kiri
          </Button>
        </div>

        {/* Floating Toolbar Showcase (Standard, Vibrant + FAB, Vertical, Fixed) */}
        <div
          className="showcase-row"
          style={{ justifyContent: "space-between", paddingTop: 8, gap: 20 }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span className="md-label-medium">Standard Icon-Only</span>
            <FloatingToolbar
              variant="standard"
              items={[
                {
                  id: "share",
                  icon: "share",
                  ariaLabel: "Bagikan",
                  active: toolbarAction === "share",
                  onClick: () => setToolbarAction("share"),
                },
                {
                  id: "comment",
                  icon: "comment",
                  ariaLabel: "Komentar",
                  active: toolbarAction === "comment",
                  onClick: () => setToolbarAction("comment"),
                },
                {
                  id: "download",
                  icon: "download",
                  ariaLabel: "Unduh",
                  active: toolbarAction === "download",
                  onClick: () => setToolbarAction("download"),
                },
              ]}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span className="md-label-medium">Vibrant + Attached FAB</span>
            <FloatingToolbar
              variant="vibrant"
              items={[
                {
                  id: "edit",
                  icon: "edit",
                  ariaLabel: "Edit",
                  onClick: () =>
                    setSnackbar({ open: true, message: "Mode Edit aktif", icon: "edit" }),
                },
                {
                  id: "palette",
                  icon: "palette",
                  ariaLabel: "Warna",
                  onClick: () =>
                    setSnackbar({ open: true, message: "Pilih warna tema", icon: "palette" }),
                },
                {
                  id: "star",
                  icon: "star",
                  ariaLabel: "Favorit",
                  active: true,
                },
              ]}
              fab={{
                icon: "add",
                onClick: () =>
                  setSnackbar({ open: true, message: "Item baru dibuat!", icon: "add_circle" }),
              }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <FloatingToolbar
              variant="standard"
              orientation="vertical"
              items={[
                { id: "zoom_in", icon: "zoom_in", ariaLabel: "Perbesar" },
                { id: "zoom_out", icon: "zoom_out", ariaLabel: "Perkecil" },
                { id: "fit", icon: "fit_screen", ariaLabel: "Sesuaikan Layar" },
              ]}
            />
            <Button
              variant={showBottomToolbar ? "filled" : "tonal"}
              size="sm"
              icon="dock_to_bottom"
              onClick={() => setShowBottomToolbar((v) => !v)}
            >
              {showBottomToolbar ? "Sembunyikan Fixed Toolbar" : "Tampilkan Fixed Toolbar"}
            </Button>
          </div>
        </div>

        {/* Interactive Context Menu Area */}
        <div
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ open: true, x: e.clientX, y: e.clientY });
          }}
          style={{
            marginTop: 6,
            padding: "24px 20px",
            borderRadius: "var(--md-sys-shape-corner-large)",
            border: "1.5px dashed var(--md-sys-color-outline)",
            backgroundColor: "var(--md-sys-color-surface-container)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            cursor: "context-menu",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Icon name="mouse" size={24} />
            <div>
              <div className="md-title-small">Area Context Menu</div>
              <div
                className="md-body-small"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Klik kanan di area ini atau tekan tombol di samping untuk membuka menu.
              </div>
            </div>
          </div>
          <Button
            variant="tonal"
            size="sm"
            icon="more_vert"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setContextMenu({ open: true, x: r.left, y: r.bottom + 6 });
            }}
          >
            Buka Context Menu
          </Button>
        </div>
      </section>

      {/* 10. Scrollable Area & Overscroll Stretch */}
      <section className="showcase-section">
        <div className="showcase-section__header">
          <h2 className="md-headline-small" style={{ margin: 0 }}>
            10. Scrollable Area &amp; Overscroll Stretch
          </h2>
          <span
            className="md-body-medium"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Scroll hingga mentok atas/bawah untuk melihat efek elemen memanjang &amp; memantul
          </span>
        </div>

        <ScrollArea
          maxHeight={280}
          alwaysShowScrollbar
          style={{
            backgroundColor: "var(--md-sys-color-surface-container)",
            border: "1px solid var(--md-sys-color-outline-variant)",
          }}
        >
          <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {Array.from({ length: 14 }, (_, idx) => {
              const shape = EXPRESSIVE_SHAPES[idx % EXPRESSIVE_SHAPES.length];
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 14,
                    padding: "12px 16px",
                    borderRadius: "var(--md-sys-shape-corner-large)",
                    backgroundColor: "var(--md-sys-color-surface-container-low)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <ShapeContainer
                      shape={shape.name}
                      size={40}
                      bg="var(--md-sys-color-primary-container)"
                      color="var(--md-sys-color-on-primary-container)"
                    >
                      <Icon name={SHAPE_ICONS[shape.name]} size={20} filled />
                    </ShapeContainer>
                    <div>
                      <div className="md-title-small">
                        Item Expressive #{idx + 1} — {shape.label}
                      </div>
                      <div
                        className="md-body-small"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        Scroll terus saat di ujung untuk merasakan stretch spring
                      </div>
                    </div>
                  </div>
                  <Badge tone={idx % 2 === 0 ? "primary" : "tertiary"}>
                    #{idx + 1}
                  </Badge>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </section>

      {/* Floating Portals */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        originRect={dialogOrigin}
        icon="auto_awesome"
        title={dialogTitle}
        description="Dialog ini beranimasi spring langsung dari posisi tombol pemicu yang Anda klik."
        actions={
          <>
            <Button variant="text" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button
              variant="filled"
              icon="check"
              onClick={() => {
                setDialogOpen(false);
                setSnackbar({
                  open: true,
                  message: `Aksi "${dialogTitle}" dikonfirmasi!`,
                  icon: "done_all",
                });
              }}
            >
              Setuju
            </Button>
          </>
        }
      >
        <TextField
          label="Catatan Opsional"
          variant="outlined"
          placeholder="Ketik sesuatu..."
        />
      </Dialog>

      <Snackbar
        open={snackbar.open}
        message={snackbar.message}
        icon={snackbar.icon}
        actionLabel={snackbar.actionLabel}
        onAction={() =>
          setSnackbar({
            open: true,
            message: "Tindakan dibatalkan!",
            icon: "undo",
          })
        }
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
      />

      <ContextMenu
        open={contextMenu.open}
        x={contextMenu.x}
        y={contextMenu.y}
        onClose={() => setContextMenu((m) => ({ ...m, open: false }))}
        items={[
          {
            id: "open",
            label: "Buka Item",
            icon: "open_in_new",
            shortcut: "Enter",
            onSelect: () =>
              setSnackbar({ open: true, message: "Membuka item...", icon: "folder_open" }),
          },
          {
            id: "rename",
            label: "Ubah Nama",
            icon: "edit",
            shortcut: "F2",
            onSelect: () =>
              setSnackbar({ open: true, message: "Mode ubah nama aktif", icon: "edit" }),
          },
          {
            id: "copy",
            label: "Salin Tautan",
            icon: "content_copy",
            shortcut: "Ctrl+C",
            onSelect: () =>
              setSnackbar({ open: true, message: "Tautan disalin ke clipboard", icon: "content_copy" }),
          },
          { id: "div-1", divider: true },
          {
            id: "delete",
            label: "Hapus Permanen",
            icon: "delete",
            shortcut: "Del",
            danger: true,
            onSelect: () =>
              setSnackbar({ open: true, message: "Item dipindahkan ke sampah", icon: "delete" }),
          },
        ]}
      />

      <Menu
        open={anchoredMenu.open}
        anchorRect={anchoredMenu.rect}
        placement={anchoredMenu.placement}
        onClose={() => setAnchoredMenu((m) => ({ ...m, open: false }))}
        items={[
          {
            id: "open",
            label: "Buka Item",
            icon: "open_in_new",
            shortcut: "Enter",
            onSelect: () =>
              setSnackbar({ open: true, message: "Membuka item...", icon: "folder_open" }),
          },
          {
            id: "rename",
            label: "Ubah Nama",
            icon: "edit",
            shortcut: "F2",
            onSelect: () =>
              setSnackbar({ open: true, message: "Mode ubah nama aktif", icon: "edit" }),
          },
          {
            id: "copy",
            label: "Salin Tautan",
            icon: "content_copy",
            shortcut: "Ctrl+C",
            onSelect: () =>
              setSnackbar({ open: true, message: "Tautan disalin ke clipboard", icon: "content_copy" }),
          },
          { id: "div-1", divider: true },
          {
            id: "delete",
            label: "Hapus Permanen",
            icon: "delete",
            shortcut: "Del",
            danger: true,
            onSelect: () =>
              setSnackbar({ open: true, message: "Item dipindahkan ke sampah", icon: "delete" }),
          },
        ]}
      />

      <ProgressSnackbar
        open={progressSnack.open}
        progress={progressSnack.progress}
        icon="cloud_upload"
        message={
          progressSnack.progress === undefined
            ? "Menyinkronkan folder..."
            : progressSnack.progress >= 100
              ? "Unggahan selesai!"
              : "Mengunggah aset proyek..."
        }
        subMessage={
          progressSnack.progress === undefined
            ? "Menunggu respons server"
            : progressSnack.progress >= 100
              ? "Semua file tersimpan"
              : "3 dari 5 file"
        }
        actionLabel={progressSnack.progress !== undefined && progressSnack.progress >= 100 ? "Tutup" : "Batal"}
        onAction={() => setProgressSnack({ open: false, progress: 0 })}
        onClose={() => setProgressSnack({ open: false, progress: 0 })}
        bottomOffset={snackbar.open ? 88 : 24}
      />

      <FloatingToolbar
        visible={showBottomToolbar}
        floating
        variant="vibrant"
        items={[
          {
            id: "share",
            icon: "share",
            ariaLabel: "Bagikan",
            onClick: () =>
              setSnackbar({ open: true, message: "Tautan dibagikan", icon: "share" }),
          },
          {
            id: "comment",
            icon: "comment",
            ariaLabel: "Komentar",
            active: true,
          },
          {
            id: "download",
            icon: "download",
            ariaLabel: "Unduh",
            onClick: () => setProgressSnack({ open: true, progress: 0 }),
          },
        ]}
        fab={{
          icon: "close",
          tone: "tertiary",
          onClick: () => setShowBottomToolbar(false),
        }}
      />
    </div>
  );
}

export default Showcase;
