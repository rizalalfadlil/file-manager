import type { MenuItem } from "../components/expressive/Menu";

export type ContextMenuTarget = {
  name: string;
  path: string;
  isDirectory: boolean;
  type?: string;
  size?: number;
  modified?: number | null;
};

export type ContextMenuActions = {
  onOpen: () => void;
  onRename: () => void;
  onProperties: () => void;
  onDelete: () => void;
};

export const createContextMenuItems = (
  actions: ContextMenuActions,
): MenuItem[] => [
  {
    id: "open",
    label: "Buka Item",
    icon: "open_in_new",
    shortcut: "Enter",
    onSelect: actions.onOpen,
  },
  {
    id: "rename",
    label: "Ubah Nama",
    icon: "edit",
    shortcut: "F2",
    onSelect: actions.onRename,
  },
  {
    id: "properties",
    label: "Properti",
    icon: "info",
    shortcut: "Ctrl + I",
    onSelect: actions.onProperties,
  },
  { id: "div-1", divider: true },
  {
    id: "delete",
    label: "Hapus Permanen",
    icon: "delete",
    shortcut: "Del",
    danger: true,
    onSelect: actions.onDelete,
  },
];
