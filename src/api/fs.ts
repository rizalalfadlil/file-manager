import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type FileItem = {
  id: string;
  name: string;
  path: string;
  type: string;
  size: number;
  modified: number | null;
  is_dir: boolean;
  is_hidden: boolean;
  extension: string | null;
};

export type ClipboardState = {
  items: Pick<FileItem, "path" | "name" | "is_dir">[];
  operation: "copy" | "cut";
};

export type BreadcrumbItem = {
  name: string;
  path: string;
};

export type DirListing = {
  path: string;
  name: string;
  breadcrumbs: BreadcrumbItem[];
  items: FileItem[];
};

export type DriveInfo = {
  name: string;
  mount_point: string;
  total_space: number;
  available_space: number;
  used_space: number;
  file_system: string;
  is_removable: boolean;
};

export type TreeNode = {
  name: string;
  path: string;
  has_children: boolean;
  kind: string;
};

export type StandardFolders = {
  home: string | null;
  desktop: string | null;
  documents: string | null;
  downloads: string | null;
  pictures: string | null;
  videos: string | null;
  music: string | null;
};

export type ItemProperties = {
  name: string;
  path: string;
  parent: string | null;
  type: string;
  size: number;
  created: number | null;
  modified: number | null;
  accessed: number | null;
  is_dir: boolean;
  is_readonly: boolean;
  is_hidden: boolean;
  is_symlink: boolean;
  permissions: string;
  item_count: number | null;
  extension: string | null;
};

export type TrashItem = {
  id: string;
  name: string;
  original_path: string;
  size_bytes: number | null;
  entry_count: number | null;
  time_deleted: number;
};

export type LargeFileScanBatch = {
  files: FileItem[];
  pending_directories: string[];
  scanned_directories: number;
  warnings: { path: string; error: string }[];
};

export type SystemThemeInfo = {
  mode: "light" | "dark";
  accent_color: string;
};

export type OpenWithApp = {
  id: string;
  name: string;
  command: string;
  icon: string | null;
  is_default: boolean;
};

export type WallpaperTarget = "desktop" | "lockscreen" | "both";

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export const fsApi = {
  // Browse, metadata, thumbnail & navigation
  getStandardFolders: () =>
    invoke<StandardFolders>("get_standard_folders"),

  listDrives: () =>
    invoke<DriveInfo[]>("list_drives"),

  listenDrivesChanged: (handler: (drives: DriveInfo[]) => void) =>
    listen<DriveInfo[]>("drives-changed", (event) => handler(event.payload)),

  listDirectory: (path: string, showHidden = false) =>
    invoke<DirListing>("list_directory", { path, showHidden }),

  listSubdirectories: (path: string, showHidden = false) =>
    invoke<TreeNode[]>("list_subdirectories", { path, showHidden }),

  getItemProperties: (path: string) =>
    invoke<ItemProperties>("get_item_properties", { path }),

  getThumbnail: (path: string, maxSize = 256) =>
    invoke<string | null>("get_thumbnail", { path, maxSize }),

  openItem: (path: string) =>
    invoke<void>("open_item", { path }),

  openTerminal: (path: string) =>
    invoke<void>("open_terminal", { path }),

  searchDirectory: (path: string, query: string, maxResults = 100) =>
    invoke<FileItem[]>("search_directory", { path, query, maxResults }),

  getSystemTheme: () =>
    invoke<SystemThemeInfo>("get_system_theme"),

  setWallpaper: (path: string, target: WallpaperTarget = "desktop") =>
    invoke<void>("set_wallpaper", { path, target }),

  scanLargeFilesBatch: (directories: string[], minimumSize: number) =>
    invoke<LargeFileScanBatch>("scan_large_files_batch", {
      directories,
      minimumSize,
    }),

  // File operations API (ready for future frontend integration)
  createFile: (path: string) =>
    invoke<FileItem>("create_file", { path }),

  createFolder: (path: string) =>
    invoke<FileItem>("create_folder", { path }),

  renameItem: (path: string, newName: string) =>
    invoke<FileItem>("rename_item", { path, newName }),

  copyItems: (sources: string[], destinationDir: string) =>
    invoke<string[]>("copy_items", { sources, destinationDir }),

  moveItems: (sources: string[], destinationDir: string) =>
    invoke<string[]>("move_items", { sources, destinationDir }),

  deleteToTrash: (paths: string[]) =>
    invoke<string[]>("delete_to_trash", { paths }),

  restoreFromTrash: (ids: string[]) =>
    invoke<void>("restore_from_trash", { ids }),

  listTrash: () =>
    invoke<TrashItem[]>("list_trash"),

  deleteFromTrash: (ids: string[]) =>
    invoke<void>("delete_from_trash", { ids }),

  deletePermanently: (paths: string[]) =>
    invoke<void>("delete_permanently", { paths }),

  // System clipboard & external drag-and-drop
  writeClipboardFiles: (paths: string[]) =>
    invoke<void>("write_clipboard_files", { paths }),

  readClipboardFiles: () =>
    invoke<string[]>("read_clipboard_files"),

  clearClipboard: () =>
    invoke<void>("clear_clipboard"),

  startExternalDrag: (paths: string[]) =>
    invoke<void>("start_external_drag", { paths }),

  openWith: (path: string) =>
    invoke<void>("open_with", { path }),

  listOpenWithApps: (path: string) =>
    invoke<OpenWithApp[]>("list_open_with_apps", { path }),

  openWithApp: (path: string, command: string) =>
    invoke<void>("open_with_app", { path, command }),

  getFileAppIcons: (extensions: string[]) =>
    invoke<Record<string, string>>("get_file_app_icons", { extensions }),
};
