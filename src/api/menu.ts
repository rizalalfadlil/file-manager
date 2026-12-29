import type { MenuItem } from "../components/expressive/Menu";
import { fsApi } from "./fs";
import type { ItemProperties } from "./fs";
import type { FileItem } from "./fs";
import type { Translate } from "./preferences";

export type ContextMenuTarget = {
  name: string;
  path: string;
  kind: "file" | "folder" | "drive" | "location";
  type?: string;
  size?: number;
  modified?: number | null;
};

const WALLPAPER_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "ico",
]);

export function isWallpaperImage(
  target: Pick<ContextMenuTarget, "kind" | "path" | "type">,
): boolean {
  if (
    target.kind !== "file" ||
    target.type !== "image" ||
    target.path.startsWith("mtp://")
  ) {
    return false;
  }
  const extension = target.path.split(".").pop()?.toLowerCase();
  return Boolean(extension && WALLPAPER_EXTENSIONS.has(extension));
}

export type ContextMenuActions = {
  onOpen: (target: ContextMenuTarget) => void;
  onOpenWith?: (target: ContextMenuTarget) => void;
  onSetWallpaper?: (target: ContextMenuTarget) => void;
  onRename: (targets: ContextMenuTarget[]) => void;
  onProperties: (targets: ContextMenuTarget[]) => void;
  onCopy: (targets: ContextMenuTarget[]) => void;
  onCut: (targets: ContextMenuTarget[]) => void;
  onBookmark: (targets: ContextMenuTarget[]) => void;
  onUnbookmark: (targets: ContextMenuTarget[]) => void;
  onDelete: (targets: ContextMenuTarget[]) => void;
  onPaste: (destination: string) => void;
  onRefresh: () => void;
};

export async function loadContextTargetProperties(
  targets: ContextMenuTarget[],
): Promise<
  (
    | {
        target: ContextMenuTarget;
        properties: ItemProperties;
        thumbnail: string | null;
      }
    | { target: ContextMenuTarget; error: string }
  )[]
> {
  return Promise.all(
    targets.map(async (target) => {
      try {
        const properties = await fsApi.getItemProperties(target.path);
        const thumbnail = properties.is_dir
          ? null
          : await fsApi.getThumbnail(target.path, 512);
        return { target, properties, thumbnail };
      } catch (error) {
        return { target, error: String(error) };
      }
    }),
  );
}

export async function renameContextTarget(
  target: ContextMenuTarget,
  newName: string,
  t: Translate,
): Promise<FileItem> {
  const trimmedName = newName.trim();
  if (!trimmedName) {
    throw new Error(t("Name cannot be empty"));
  }
  return fsApi.renameItem(target.path, trimmedName);
}

export const getContextMenuItems = (
  targets: ContextMenuTarget[],
  pasteDestination: string,
  clipboardAvailable: boolean,
  actions: ContextMenuActions,
  t: Translate,
  isBookmarked: (path: string) => boolean = () => false,
): MenuItem[] => {
  const actionableTargets = targets.filter(
    (target) => target.kind === "file" || target.kind === "folder",
  );
  const items: MenuItem[] = [];

  if (targets.length === 1 && targets[0].kind !== "location") {
    const target = targets[0];
    items.push({
      id: "open",
      label:
        target.kind === "drive"
          ? t("Open Drive")
          : target.kind === "folder"
            ? t("Open Folder")
            : t("Open File"),
      icon: "open_in_new",
      shortcut: "Enter",
      onSelect: () => actions.onOpen(target),
    });
    if (actions.onOpenWith) {
      items.push({
        id: "open-with",
        label: t("Open with..."),
        icon: "open_with",
        onSelect: () => actions.onOpenWith?.(target),
      });
    }
    if (actions.onSetWallpaper && isWallpaperImage(target)) {
      items.push({
        id: "set-wallpaper",
        label: t("Set as Wallpaper"),
        icon: "wallpaper",
        onSelect: () => actions.onSetWallpaper?.(target),
      });
    }
  }

  if (actionableTargets.length === 1) {
    items.push({
      id: "rename",
      label: t("Rename"),
      icon: "edit",
      shortcut: "F2",
      onSelect: () => actions.onRename(actionableTargets),
    });
  }

  if (targets.some((target) => target.kind !== "location")) {
    items.push({
      id: "properties",
      label:
        targets.length > 1
          ? t("Properties ({count} items)", { count: targets.length })
          : t("Properties"),
      icon: "info",
      shortcut: targets.length === 1 ? "Ctrl + I" : undefined,
      onSelect: () => actions.onProperties(targets),
    });
  }

  if (actionableTargets.length === 0) {
    items.push({
      id: "refresh",
      label: t("Refresh"),
      icon: "refresh",
      shortcut: "F5",
      onSelect: actions.onRefresh,
    });
  }
  if (actionableTargets.length > 0) {
    const allActionableBookmarked = actionableTargets.every((target) =>
      isBookmarked(target.path),
    );
    items.push(
      { id: "div-actions", divider: true },
      {
        id: "copy",
        label: targets.length > 1 ? t("Copy Items") : t("Copy"),
        icon: "content_copy",
        shortcut: "Ctrl + C",
        onSelect: () => actions.onCopy(actionableTargets),
      },
      {
        id: "cut",
        label: targets.length > 1 ? t("Cut Selected Items") : t("Cut"),
        icon: "content_cut",
        shortcut: "Ctrl + X",
        onSelect: () => actions.onCut(actionableTargets),
      },
      {
        id: "bookmark",
        label: allActionableBookmarked ? t("Remove Bookmark") : t("Bookmark"),
        icon: allActionableBookmarked ? "bookmark_remove" : "bookmark_add",
        onSelect: () =>
          allActionableBookmarked
            ? actions.onUnbookmark(actionableTargets)
            : actions.onBookmark(actionableTargets),
      },
      {
        id: "delete",
        label: t("Delete to Trash"),
        icon: "delete",
        shortcut: "Del",
        danger: true,
        onSelect: () => actions.onDelete(actionableTargets),
      },
    );
  }

  if (clipboardAvailable && pasteDestination) {
    const pasteIntoFolder =
      targets.length === 1 && targets[0].kind === "folder";
    const destination = pasteIntoFolder ? targets[0].path : pasteDestination;
    items.push(
      { id: "div-paste", divider: true },
      {
        id: "paste",
        label: pasteIntoFolder ? t("Paste Into Folder") : t("Paste Here"),
        icon: "content_paste",
        shortcut: "Ctrl + V",
        onSelect: () => actions.onPaste(destination),
      },
    );
  }

  return items;
};
