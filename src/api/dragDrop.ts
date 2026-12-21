import { createContext, useContext } from "react";

export type DropMode = "move" | "copy";

export type DragDropContextValue = {
  /** Currently hovered destination folder path during external or internal drag */
  dropTargetPath: string | null;
  setDropTargetPath: (path: string | null) => void;
  /** Paths currently being dragged internally inside the app */
  draggingPaths: string[];
  setDraggingPaths: (paths: string[]) => void;
  /** Execute drop of source paths into a destination directory */
  handleDropFiles: (
    sources: string[],
    destinationDir: string,
    mode: DropMode,
  ) => void;
};

const DragDropContext = createContext<DragDropContextValue | null>(null);

export const DragDropProvider = DragDropContext.Provider;

export function useDragDrop(): DragDropContextValue | null {
  return useContext(DragDropContext);
}

/**
 * Helper to check if a drop into destinationDir is invalid (e.g. dropping a folder into itself or its descendant).
 */
export function isInvalidDropTarget(
  sources: string[],
  destinationDir: string,
): boolean {
  if (!destinationDir || sources.length === 0) return true;
  const normalize = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "");
  const dest = normalize(destinationDir);
  const isWin = /^[a-z]:/i.test(dest);
  const eq = (a: string, b: string) =>
    isWin ? a.toLowerCase() === b.toLowerCase() : a === b;
  const startsWithDir = (child: string, parent: string) => {
    const c = isWin ? child.toLowerCase() : child;
    const p = isWin ? parent.toLowerCase() : parent;
    return c === p || c.startsWith(`${p}/`);
  };

  return sources.some((src) => {
    const normSrc = normalize(src);
    return eq(normSrc, dest) || startsWithDir(dest, normSrc);
  });
}
