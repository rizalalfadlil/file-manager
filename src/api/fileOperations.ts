import { fsApi } from "./fs";
import type { ClipboardState } from "./fs";

export type FileOperationUndo =
  | { kind: "copy"; paths: string[] }
  | {
      kind: "cut";
      moves: { sourcePath: string; destinationPath: string }[];
    }
  | { kind: "delete"; trashIds: string[]; expectedCount: number };

export class FileOperationCancelledError extends Error {
  constructor() {
    super("File operation was cancelled");
    this.name = "FileOperationCancelledError";
  }
}

export type OperationProgress = (completed: number, total: number) => void;

function parentPath(path: string): string {
  const normalized = path.replace(/[\\/]+$/, "");
  const separator = Math.max(
    normalized.lastIndexOf("/"),
    normalized.lastIndexOf("\\"),
  );
  if (separator < 0) return "";
  if (separator === 2 && normalized[1] === ":") {
    return normalized.slice(0, 3);
  }
  return normalized.slice(0, separator) || normalized.slice(0, 1);
}

function pathsMatch(left: string, right: string): boolean {
  const normalize = (path: string) =>
    path.replace(/\\/g, "/").replace(/\/+$/, "");
  const normalizedLeft = normalize(left);
  const normalizedRight = normalize(right);
  const isWindowsPath =
    /^[a-z]:/i.test(normalizedLeft) || /^[a-z]:/i.test(normalizedRight);
  return isWindowsPath
    ? normalizedLeft.toLowerCase() === normalizedRight.toLowerCase()
    : normalizedLeft === normalizedRight;
}

async function rollbackPaste(
  operation: ClipboardState["operation"],
  completed: { sourcePath: string; destinationPath: string }[],
): Promise<void> {
  if (operation === "copy") {
    const paths = completed.map((item) => item.destinationPath);
    if (paths.length) await fsApi.deletePermanently(paths);
    return;
  }
  for (const item of [...completed].reverse()) {
    const parent = parentPath(item.sourcePath);
    if (!parent) throw new Error(`Folder asal tidak valid: ${item.sourcePath}`);
    const restored = await fsApi.moveItems([item.destinationPath], parent);
    if (!pathsMatch(restored[0], item.sourcePath)) {
      throw new Error(`Item tidak dapat dipulihkan ke ${item.sourcePath}`);
    }
  }
}

export async function pasteClipboard(
  clipboard: ClipboardState,
  destination: string,
  reportProgress: OperationProgress,
  isCancelled: () => boolean,
): Promise<FileOperationUndo> {
  if (!destination) throw new Error("Folder tujuan tidak valid");
  if (clipboard.items.length === 0) throw new Error("Clipboard kosong");

  const sourcePaths = clipboard.items.map((item) => item.path);
  if (
    clipboard.operation === "cut" &&
    sourcePaths.some((path) => pathsMatch(parentPath(path), destination))
  ) {
    throw new Error("Item sudah berada di folder tujuan");
  }

  const completed: { sourcePath: string; destinationPath: string }[] = [];
  try {
    for (const [index, sourcePath] of sourcePaths.entries()) {
      if (isCancelled()) throw new FileOperationCancelledError();
      const [destinationPath] =
        clipboard.operation === "copy"
          ? await fsApi.copyItems([sourcePath], destination)
          : await fsApi.moveItems([sourcePath], destination);
      completed.push({ sourcePath, destinationPath });
      reportProgress(index + 1, sourcePaths.length);
    }
  } catch (error) {
    try {
      await rollbackPaste(clipboard.operation, completed);
    } catch (rollbackError) {
      throw new Error(
        `${error}; rollback failed and some items may remain changed: ${rollbackError}`,
      );
    }
    throw error;
  }

  return clipboard.operation === "copy"
    ? { kind: "copy", paths: completed.map((item) => item.destinationPath) }
    : { kind: "cut", moves: completed };
}

export async function deleteItemsToTrash(
  paths: string[],
  reportProgress: OperationProgress,
  isCancelled: () => boolean,
): Promise<FileOperationUndo> {
  if (paths.length === 0) throw new Error("Tidak ada item yang dipilih");
  const trashIds: string[] = [];
  try {
    for (const [index, path] of paths.entries()) {
      if (isCancelled()) throw new FileOperationCancelledError();
      trashIds.push(...(await fsApi.deleteToTrash([path])));
      reportProgress(index + 1, paths.length);
    }
  } catch (error) {
    try {
      if (trashIds.length) await fsApi.restoreFromTrash(trashIds);
    } catch (rollbackError) {
      throw new Error(
        `${error}; rollback failed and some items may remain in Trash: ${rollbackError}`,
      );
    }
    throw error;
  }
  return { kind: "delete", trashIds, expectedCount: paths.length };
}

export async function undoFileOperation(
  operation: FileOperationUndo,
): Promise<void> {
  if (operation.kind === "copy") {
    if (operation.paths.length > 0) {
      await fsApi.deletePermanently(operation.paths);
    }
    return;
  }

  if (operation.kind === "delete") {
    if (operation.trashIds.length !== operation.expectedCount) {
      throw new Error("Undo delete tidak tersedia untuk semua item");
    }
    await fsApi.restoreFromTrash(operation.trashIds);
    return;
  }

  for (const move of [...operation.moves].reverse()) {
    const originalParent = parentPath(move.sourcePath);
    if (!originalParent) {
      throw new Error(`Folder asal tidak valid: ${move.sourcePath}`);
    }
    const [restoredPath] = await fsApi.moveItems(
      [move.destinationPath],
      originalParent,
    );
    if (!pathsMatch(restoredPath, move.sourcePath)) {
      throw new Error(`Item tidak dapat dipulihkan ke ${move.sourcePath}`);
    }
  }
}
