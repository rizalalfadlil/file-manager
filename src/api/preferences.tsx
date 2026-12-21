import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { fsApi } from "./fs";
import { applyDynamicSystemTheme, clearDynamicTheme } from "./theme";

export type Language = "id" | "en";
export type ThemeMode = "light" | "dark" | "system";
export type PaletteId =
  | "system"
  | "berry"
  | "sage"
  | "amber"
  | "ocean"
  | "crimson"
  | "teal"
  | "indigo"
  | "rose";
type MessageValues = Record<string, string | number>;
export type Translate = (key: string, values?: MessageValues) => string;

type PreferencesContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  themeMode: ThemeMode;
  setThemeMode: (theme: ThemeMode) => void;
  palette: PaletteId;
  setPalette: (palette: PaletteId) => void;
  systemThemeMode: "light" | "dark";
  t: Translate;
};

type Preferences = Pick<
  PreferencesContextValue,
  "language" | "themeMode" | "palette"
>;

const STORAGE_KEY = "file-manager-preferences";
const DEFAULT_PREFERENCES: Preferences = {
  language: "id",
  themeMode: "system",
  palette: "system",
};

const messages: Record<Language, Record<string, string>> = {
  id: {
    "Settings": "Pengaturan",
    "Language": "Bahasa",
    "Theme": "Tema",
    "Theme: {palette} ({theme})": "Tema: {palette} ({theme})",
    "Color palette": "Palet warna",
    "Light": "Terang",
    "Dark": "Gelap",
    "System": "Sistem",
    "Indonesian": "Bahasa Indonesia",
    "English": "Inggris",
    "Appearance": "Tampilan",
    "General": "Umum",
    "Berry": "Berry",
    "Sage": "Sage",
    "Amber": "Amber",
    "Ocean": "Ocean",
    "Crimson": "Crimson",
    "Teal": "Teal",
    "Indigo": "Indigo",
    "Rose": "Rose",
    "Navigation": "Navigasi",
    "Close navigation menu": "Tutup menu navigasi",
    "Open navigation menu": "Buka menu navigasi",
    "DIRECTORIES": "DIREKTORI",
    "Desktop": "Desktop",
    "Documents": "Dokumen",
    "Downloads": "Unduhan",
    "Pictures": "Gambar",
    "Videos": "Video",
    "Music": "Musik",
    "New Folder": "Folder Baru",
    "Open Folder": "Buka Folder",
    "Open File": "Buka File",
    "Cut Folders": "Potong Folder",
    "Copy Files": "Salin File",
    "Cut Items": "Potong Item",
    "Paste Here": "Tempel di Sini",
    "Paste Into Folder": "Tempel ke Folder",
    "Shortcut": "Pintasan",
    "Home": "Beranda",
    "Bookmark": "Bookmark",
    "Trash": "Sampah",
    "Directories": "Direktori",
    "Storages": "Penyimpanan",
    "Expand directory tree": "Perluas pohon direktori",
    "Collapse directory tree": "Ciutkan pohon direktori",
    "Directory tree": "Pohon direktori",
    "Collapse {name}": "Ciutkan {name}",
    "Expand {name}": "Perluas {name}",
    "This PC": "Komputer Ini",
    "Folder": "Folder",
    "Loading...": "Memuat...",
    "Search this folder": "Cari di folder ini",
    "Search Folder": "Cari Folder",
    "Search": "Cari",
    "Searching...": "Sedang mencari...",
    "No matching items found": "Tidak ada item yang cocok",
    "Type to search in current folder": "Ketik untuk mencari di folder ini",
    "Close": "Tutup",
    "Sort": "Urutkan",
    "Name": "Nama",
    "Size": "Ukuran",
    "Modified": "Diubah",
    "Filter": "Filter",
    "List view": "Tampilan daftar",
    "Grid view": "Tampilan kisi",
    "Open": "Buka",
    "Copy": "Salin",
    "Cut": "Potong",
    "Paste": "Tempel",
    "Delete": "Hapus",
    "Delete selected": "Hapus yang dipilih",
    "Select All": "Pilih Semua",
    "Deselect All": "Batalkan Pilihan",
    "Invert Selection": "Balikkan Pilihan",
    "{count} items selected": "{count} item dipilih",
    "Folder is empty": "Folder kosong",
    "Rename": "Ubah Nama",
    "Rename {name}": "Ubah Nama {name}",
    "Name cannot be empty": "Nama tidak boleh kosong",
    "Cancel": "Batal",
    "OK": "Oke",
    "Properties": "Properti",
    "Properties ({count} items)": "Properti ({count} item)",
    "{name} Properties": "Properti {name}",
    "Type": "Jenis",
    "Path": "Lokasi",
    "Created": "Dibuat",
    "Last Modified": "Terakhir Diubah",
    "Permissions": "Izin",
    "{count} items": "{count} item",
    "item(s)": "item",
    "Used": "Digunakan",
    "Open Drive": "Buka Drive",
    "Copy Item": "Salin Item",
    "Copy Items": "Salin Item",
    "Cut Item": "Potong Item",
    "Cut Selected Items": "Potong Item Terpilih",
    "Delete to Trash": "Pindahkan ke Sampah",
    "No subfolders": "Tidak ada subfolder",
    "Refresh": "Muat Ulang",
    "More options": "Opsi lainnya",
    "Toggle dark mode": "Alihkan mode gelap",
    "Active palette: {palette} ({theme})": "Palet aktif: {palette} ({theme})",
    "Progress": "Progres",
    "Circular progress": "Progres melingkar",
    "Carousel": "Karusel",
    "Previous slide": "Slide sebelumnya",
    "Next slide": "Slide berikutnya",
    "Slides": "Slide",
    "Choose slide": "Pilih slide",
    "carousel": "karusel",
    "slide": "slide",
    "Go to slide {index}": "Buka slide {index}",
    "Go to slide {index}: {label}": "Buka slide {index}: {label}",
    "Slide {index} of {total}": "Slide {index} dari {total}",
    "Slide {index} of {total}: {label}": "Slide {index} dari {total}: {label}",
    "Remove {name}": "Hapus {name}",
    "Previous Folder": "Folder Sebelumnya",
    "Reopen Closed Folder": "Buka Kembali Folder",
    "Parent Folder": "Folder Induk",
    "Refresh (F5 or Ctrl + R)": "Muat Ulang (F5 atau Ctrl + R)",
    "Previous Folder (Alt + Left Arrow)": "Folder Sebelumnya (Alt + Panah Kiri)",
    "Reopen Closed Folder (Alt + Right Arrow)": "Buka Kembali Folder (Alt + Panah Kanan)",
    "Parent Folder (Alt + Up Arrow)": "Folder Induk (Alt + Panah Atas)",
    "Close notification": "Tutup notifikasi",
    "Close progress": "Tutup progres",
    "Loading": "Memuat",
    "Cancel operation": "Batalkan",
    "Operation already in progress": "Operasi lain sedang berjalan",
    "Wait for the current operation to finish": "Tunggu operasi yang sedang berjalan selesai",
    "Preparing...": "Menyiapkan...",
    "{completed} of {total} items": "{completed} dari {total} item",
    "Restoring changes...": "Mengembalikan perubahan...",
    "Changes were undone": "Perubahan berhasil dibatalkan",
    "Undo failed: {error}": "Gagal membatalkan: {error}",
    "Operation cancelled": "Operasi dibatalkan",
    "Operation failed: {error}": "Operasi gagal: {error}",
    "{count} items copied": "{count} item disalin",
    "{count} items cut": "{count} item dipotong",
    "Copying items...": "Menyalin item...",
    "Moving items...": "Memindahkan item...",
    "{count} items pasted successfully": "{count} item berhasil ditempel",
    "Moving items to Trash...": "Memindahkan item ke Sampah...",
    "{count} items moved to Trash": "{count} item dipindahkan ke Sampah",
    "{count}/{expected} items can be restored": "{count}/{expected} item dapat dipulihkan",
    "Failed to open item: {error}": "Gagal membuka item: {error}",
    "Failed to load properties: {error}": "Gagal memuat properti: {error}",
    "Failed to open file: {error}": "Gagal membuka file: {error}",
    "Failed to open terminal: {error}": "Gagal membuka terminal: {error}",
    "Failed to rename: {error}": "Gagal mengubah nama: {error}",
    "Item renamed successfully": "Nama item berhasil diubah",
    "File name": "Nama file",
    "Terminal": "Terminal",
    "Show all": "Tampilkan semua",
    "Apply language and appearance preferences": "Atur bahasa dan tampilan aplikasi",
    "Choose how the app looks": "Pilih tampilan aplikasi",
    "Choose the app display language": "Pilih bahasa tampilan aplikasi",
    "Choose a color palette": "Pilih palet warna",
    "Drive": "Drive",
    "Document": "Dokumen",
    "Spreadsheet": "Spreadsheet",
    "Presentation": "Presentasi",
    "Image": "Gambar",
    "Video": "Video",
    "Audio": "Audio",
    "Archive": "Arsip",
    "Text": "Teks",
    "Code": "Kode",
    "Executable": "Aplikasi",
    "Other": "Lainnya",
  },
  en: {},
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function readPreferences(): Preferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_PREFERENCES;
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object") return DEFAULT_PREFERENCES;

    const value = parsed as Partial<Preferences>;
    const validPalettes: PaletteId[] = [
      "system",
      "berry",
      "sage",
      "amber",
      "ocean",
      "crimson",
      "teal",
      "indigo",
      "rose",
    ];
    return {
      language: value.language === "en" ? "en" : "id",
      themeMode:
        value.themeMode === "light" ||
        value.themeMode === "dark" ||
        value.themeMode === "system"
          ? value.themeMode
          : "system",
      palette:
        value.palette && validPalettes.includes(value.palette)
          ? value.palette
          : "system",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [preferences, setPreferences] = useState<Preferences>(readPreferences);
  const [systemThemeMode, setSystemThemeMode] = useState<"light" | "dark">(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    document.documentElement.lang = preferences.language;
  }, [preferences.language]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-palette", preferences.palette);
    let cancelled = false;

    const applyTheme = async () => {
      let systemMode: "light" | "dark" = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches
        ? "dark"
        : "light";
      let systemAccent = "#0078d4";

      try {
        const sys = await fsApi.getSystemTheme();
        if (sys.mode === "dark" || sys.mode === "light") {
          systemMode = sys.mode;
        }
        if (sys.accent_color) {
          systemAccent = sys.accent_color;
        }
      } catch {
        // Fallback to matchMedia + default accent
      }

      if (cancelled) return;

      setSystemThemeMode(systemMode);
      root.style.setProperty("--settings-swatch-system-accent", systemAccent);

      const isDark =
        preferences.themeMode === "dark" ||
        (preferences.themeMode === "system" && systemMode === "dark");
      root.setAttribute("data-theme", isDark ? "dark" : "light");
      root.style.colorScheme = isDark ? "dark" : "light";

      if (preferences.palette === "system") {
        applyDynamicSystemTheme(systemAccent, isDark);
      } else {
        clearDynamicTheme();
      }
    };

    void applyTheme();

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => void applyTheme();
    const onFocus = () => void applyTheme();
    mediaQuery.addEventListener("change", onMediaChange);
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      mediaQuery.removeEventListener("change", onMediaChange);
      window.removeEventListener("focus", onFocus);
    };
  }, [preferences.palette, preferences.themeMode]);

  const value = useMemo<PreferencesContextValue>(() => {
    const t: Translate = (key, values) => {
      const template = messages[preferences.language][key] ?? key;
      return Object.entries(values ?? {}).reduce(
        (result, [name, replacement]) =>
          result.split(`{${name}}`).join(String(replacement)),
        template,
      );
    };
    return {
      ...preferences,
      systemThemeMode,
      setLanguage: (language) =>
        setPreferences((current) => ({ ...current, language })),
      setThemeMode: (themeMode) =>
        setPreferences((current) => ({ ...current, themeMode })),
      setPalette: (palette) =>
        setPreferences((current) => ({ ...current, palette })),
      t,
    };
  }, [preferences, systemThemeMode]);

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return context;
}
