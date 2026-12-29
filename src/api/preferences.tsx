import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { fsApi } from "./fs";
import {
  applyDynamicSystemTheme,
  clearDynamicTheme,
  PALETTE_SEEDS,
  SchemeVariant,
} from "./theme";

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
  schemeVariant: SchemeVariant;
  setSchemeVariant: (variant: SchemeVariant) => void;
  systemThemeMode: "light" | "dark";
  systemAccentColor: string;
  t: Translate;
};

type Preferences = Pick<
  PreferencesContextValue,
  "language" | "themeMode" | "palette" | "schemeVariant"
>;

const STORAGE_KEY = "file-manager-preferences";
const DEFAULT_PREFERENCES: Preferences = {
  language: "id",
  themeMode: "system",
  palette: "system",
  schemeVariant: "tonal-spot",
};

const messages: Record<Language, Record<string, string>> = {
  id: {
    "Settings": "Pengaturan",
    "Language": "Bahasa",
    "Theme": "Tema",
    "Large Files": "File Besar",
    "Theme: {palette} ({theme})": "Tema: {palette} ({theme})",
    "Color palette": "Palet warna",
    "Mode": "Mode",
    "Palette variant": "Varian palet",
    "Tonal Spot": "Tonal Spot",
    "Expressive": "Ekspresif",
    "Fruit Salad": "Fruit Salad",
    "Rainbow": "Pelangi",
    "Vibrant": "Vibrant",
    "Neutral": "Netral",
    "Monochrome": "Monokrom",
    "Fidelity": "Fidelitas",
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
    "Folder name": "Nama folder",
    "Create": "Buat",
    "Folder created successfully": "Folder berhasil dibuat",
    "Failed to create folder: {error}": "Gagal membuat folder: {error}",
    "Invalid folder name": "Nama folder tidak valid",
    "Open Folder": "Buka Folder",
    "Open File": "Buka File",
    "Open with": "Buka dengan",
    "Open with...": "Buka dengan...",
    "Set as Wallpaper": "Jadikan Wallpaper",
    'Choose where to apply "{name}"': 'Pilih tempat menerapkan "{name}"',
    "Wallpaper": "Wallpaper",
    "Set as desktop wallpaper": "Jadikan wallpaper desktop",
    "Lock screen": "Layar kunci",
    "Set as lock screen wallpaper": "Jadikan wallpaper layar kunci",
    "Both": "Keduanya",
    "Set as desktop and lock screen wallpaper": "Jadikan wallpaper desktop dan layar kunci",
    "Apply": "Terapkan",
    "Wallpaper set": "Wallpaper berhasil diterapkan",
    "Failed to set wallpaper: {error}": "Gagal menerapkan wallpaper: {error}",
    'Choose an application to open "{name}"': 'Pilih aplikasi untuk membuka "{name}"',
    "Loading supported applications...": "Memuat aplikasi yang didukung...",
    "No supported applications found": "Tidak ada aplikasi yang didukung",
    "Default": "Bawaan",
    "Cut Folders": "Potong Folder",
    "Copy Files": "Salin File",
    "Cut Items": "Potong Item",
    "Paste Here": "Tempel di Sini",
    "Paste Into Folder": "Tempel ke Folder",
    "Menu": "Menu",
    "Home": "Beranda",
    "Bookmark": "Bookmark",
    "Bookmarks": "Bookmark",
    "Remove Bookmark": "Hapus Bookmark",
    "QUICK ACCESS": "AKSES CEPAT",
    "{count} bookmarks": "{count} bookmark",
    "{count} unavailable": "{count} tidak tersedia",
    "Ready to open": "Siap dibuka",
    "Clear all": "Hapus semua",
    "No bookmarks yet": "Belum ada bookmark",
    "Items you bookmark will appear here.": "Item yang Anda bookmark akan muncul di sini.",
    "Added": "Ditambahkan",
    "Remove": "Hapus",
    "Unavailable": "Tidak tersedia",
    "Trash": "Sampah",
    "Large files": "File besar",
    "Storage Management": "Kelola Penyimpanan",
    "SPACE CARE": "KELOLA RUANG",
    "Review large files and manage items already in Trash.": "Tinjau file berukuran besar dan kelola item di Sampah.",
    "space in recommendations": "ruang dari rekomendasi",
    "potential space found": "perkiraan ruang dari file besar",
    "A careful cleanup": "Bersihkan dengan aman",
    "Only files at least 500 MB in your standard folders are listed. Nothing is removed automatically; selected files are moved to Trash so you can restore them.": "Hanya file berukuran minimal 500 MB di folder standar yang ditampilkan. Tidak ada yang dihapus otomatis; file pilihan dipindahkan ke Sampah agar dapat dipulihkan.",
    "Scan folders": "Pindai folder",
    "Scan again": "Pindai lagi",
    "Scanning...": "Memindai...",
    "Scanning standard folders...": "Memindai folder standar...",
    "Cancel scan": "Batalkan pemindaian",
    "Folders scanned: {count}": "Folder dipindai: {count}",
    "Some folders could not be scanned ({count})": "Beberapa folder tidak dapat dipindai ({count})",
    "Folder is unavailable": "Folder tidak tersedia",
    "No standard user folders are available": "Tidak ada folder pengguna standar yang tersedia",
    "Scan cancelled": "Pemindaian dibatalkan",
    "Scan cancelled; showing results found so far": "Pemindaian dibatalkan; hasil yang ditemukan tetap ditampilkan",
    "Results found before cancellation are still shown.": "Hasil yang ditemukan sebelum pembatalan tetap ditampilkan.",
    "No large files found": "Tidak ada file besar",
    "No files of 500 MB or larger were found in the scanned folders.": "Tidak ditemukan file berukuran 500 MB atau lebih besar di folder yang dipindai.",
    "The scan could not be completed": "Pemindaian tidak dapat diselesaikan",
    "Could not scan folders: {error}": "Gagal memindai folder: {error}",
    "Could not load Trash: {error}": "Gagal memuat Sampah: {error}",
    "Select all": "Pilih semua",
    "Deselect all": "Batalkan pilihan",
    "{count} files found": "{count} file ditemukan",
    "Move selected to Trash": "Pindahkan pilihan ke Sampah",
    "Moving files to Trash...": "Memindahkan file ke Sampah...",
    "{count} files moved to Trash": "{count} file dipindahkan ke Sampah",
    "Move selected files to Trash?": "Pindahkan file pilihan ke Sampah?",
    "Moved files can be restored from Trash.": "File yang dipindahkan dapat dipulihkan dari Sampah.",
    "Move to Trash": "Pindahkan ke Sampah",
    "Select {name}": "Pilih {name}",
    "{count} items in Trash": "{count} item di Sampah",
    "Refresh Trash": "Muat ulang Sampah",
    "Restore selected": "Pulihkan pilihan",
    "Restoring items...": "Memulihkan item...",
    "{count} items restored": "{count} item dipulihkan",
    "Delete permanently": "Hapus permanen",
    "Permanently deleting items...": "Menghapus item secara permanen...",
    "{count} items permanently deleted": "{count} item dihapus permanen",
    "Empty Trash": "Kosongkan Sampah",
    "Emptying Trash...": "Mengosongkan Sampah...",
    "Trash emptied": "Sampah dikosongkan",
    "Empty Trash permanently?": "Kosongkan Sampah secara permanen?",
    "Permanently delete selected items?": "Hapus item pilihan secara permanen?",
    "This permanently deletes all {count} items in Trash. This cannot be undone.": "Semua {count} item di Sampah akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.",
    "This permanently deletes {count} selected items. This cannot be undone.": "{count} item pilihan akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.",
    "Original location": "Lokasi asal",
    "Date unavailable": "Tanggal tidak tersedia",
    "Trash is empty": "Sampah kosong",
    "Items you move to Trash will appear here.": "Item yang dipindahkan ke Sampah akan muncul di sini.",
    "Try again": "Coba lagi",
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
    "Mark the file so you can find it more easily":"tandai file untuk menemukannya lebih mudah",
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
    "Find files that are taking up space, permanently delete them or restore them from the Trash": "Telusuri file yang membebani, hapus permanen atau kembalikan file dari sampah",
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
    const validVariants: SchemeVariant[] = [
      "tonal-spot",
      "expressive",
      "fruit-salad",
      "rainbow",
      "vibrant",
      "neutral",
      "monochrome",
      "fidelity",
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
      schemeVariant:
        value.schemeVariant && validVariants.includes(value.schemeVariant)
          ? value.schemeVariant
          : "tonal-spot",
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
  const [systemAccentColor, setSystemAccentColor] = useState("#0078d4");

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
    let lastApplied: string | null = null;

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

      const isDark =
        preferences.themeMode === "dark" ||
        (preferences.themeMode === "system" && systemMode === "dark");
      const signature = `${systemMode}|${systemAccent}|${isDark}|${preferences.palette}|${preferences.schemeVariant}`;
      if (signature === lastApplied) return;
      lastApplied = signature;

      setSystemThemeMode(systemMode);
      setSystemAccentColor(systemAccent);
      root.style.setProperty("--settings-swatch-system-accent", systemAccent);

      root.setAttribute("data-theme", isDark ? "dark" : "light");
      root.style.colorScheme = isDark ? "dark" : "light";

      if (preferences.palette === "system") {
        applyDynamicSystemTheme(
          systemAccent,
          isDark,
          preferences.schemeVariant,
        );
      } else if (preferences.schemeVariant !== "tonal-spot") {
        applyDynamicSystemTheme(
          PALETTE_SEEDS[preferences.palette] ?? "#6750a4",
          isDark,
          preferences.schemeVariant,
        );
      } else {
        clearDynamicTheme();
      }
    };

    void applyTheme();

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => void applyTheme();
    const onFocus = () => void applyTheme();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void applyTheme();
    };
    // Desktop colors can change live (matugen, kde-material-you-colors, GNOME).
    const pollId = window.setInterval(() => void applyTheme(), 3000);

    mediaQuery.addEventListener("change", onMediaChange);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
      mediaQuery.removeEventListener("change", onMediaChange);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [preferences.palette, preferences.themeMode, preferences.schemeVariant]);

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
      systemAccentColor,
      setLanguage: (language) =>
        setPreferences((current) => ({ ...current, language })),
      setThemeMode: (themeMode) =>
        setPreferences((current) => ({ ...current, themeMode })),
      setPalette: (palette) =>
        setPreferences((current) => ({ ...current, palette })),
      setSchemeVariant: (schemeVariant) =>
        setPreferences((current) => ({ ...current, schemeVariant })),
      t,
    };
  }, [preferences, systemThemeMode, systemAccentColor]);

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
