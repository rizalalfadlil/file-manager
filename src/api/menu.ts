import type { MenuItem } from "../components/expressive/Menu";
import { fsApi } from "./fs";
import type { ItemProperties } from "./fs";
import type { FileItem } from "./fs";

export type ContextMenuTarget = {
  name: string;
  path: string;
  kind: "file" | "folder" | "drive" | "location";
  type?: string;
  size?: number;
  modified?: number | null;
};

export type ContextMenuActions = {
  onOpen: (target: ContextMenuTarget) => void;
  onRename: (targets: ContextMenuTarget[]) => void;
  onProperties: (targets: ContextMenuTarget[]) => void;
  onCopy: (targets: ContextMenuTarget[]) => void;
  onCut: (targets: ContextMenuTarget[]) => void;
  onDelete: (targets: ContextMenuTarget[]) => void;
  onPaste: (destination: string) => void;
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
): Promise<FileItem> {
  const trimmedName = newName.trim();
  if (!trimmedName) {
    throw new Error("Nama tidak boleh kosong");
  }
  return fsApi.renameItem(target.path, trimmedName);
}

export const getContextMenuItems = (
  targets: ContextMenuTarget[],
  pasteDestination: string,
  clipboardAvailable: boolean,
  actions: ContextMenuActions,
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
          ? "Buka Drive"
          : target.kind === "folder"
            ? "Buka Folder"
            : "Buka File",
      icon: "open_in_new",
      shortcut: "Enter",
      onSelect: () => actions.onOpen(target),
    });
  }

  if (actionableTargets.length === 1) {
    items.push({
      id: "rename",
      label: "Ubah Nama",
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
          ? `Properti (${targets.length} item)`
          : "Properti",
      icon: "info",
      shortcut: targets.length === 1 ? "Ctrl + I" : undefined,
      onSelect: () => actions.onProperties(targets),
    });
  }

  if (actionableTargets.length > 0) {
    items.push(
      { id: "div-actions", divider: true },
      {
        id: "copy",
        label: targets.length > 1 ? "Salin Item" : "Salin",
        icon: "content_copy",
        shortcut: "Ctrl + C",
        onSelect: () => actions.onCopy(actionableTargets),
      },
      {
        id: "cut",
        label: targets.length > 1 ? "Potong Item" : "Potong",
        icon: "content_cut",
        shortcut: "Ctrl + X",
        onSelect: () => actions.onCut(actionableTargets),
      },
      {
        id: "delete",
        label: "Hapus ke Sampah",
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
    const destination =
      pasteIntoFolder ? targets[0].path : pasteDestination;
    items.push(
      { id: "div-paste", divider: true },
      {
        id: "paste",
        label: pasteIntoFolder ? "Tempel ke Folder" : "Tempel di Sini",
        icon: "content_paste",
        shortcut: "Ctrl + V",
        onSelect: () => actions.onPaste(destination),
      },
    );
  }

  return items;
};
