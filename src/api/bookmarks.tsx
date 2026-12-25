import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type BookmarkEntry = {
  path: string;
  addedAt: number;
};

type BookmarkContextValue = {
  entries: BookmarkEntry[];
  isBookmarked: (path: string) => boolean;
  bookmarkPaths: (paths: string[]) => void;
  unbookmarkPaths: (paths: string[]) => void;
  clearBookmarks: () => void;
};

const STORAGE_KEY = "file-manager-bookmarks:v1";

function readStoredBookmarks(): BookmarkEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const entries: BookmarkEntry[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const rawPath =
        typeof item === "string"
          ? item
          : typeof item === "object" && item !== null && "path" in item
            ? (item as { path?: unknown }).path
            : "";
      const path = typeof rawPath === "string" ? rawPath : "";
      const normalized = path.trim();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      const addedAt =
        typeof item === "object" && item !== null && "addedAt" in item
          ? Number((item as { addedAt?: unknown }).addedAt) || 0
          : 0;
      entries.push({ path: normalized, addedAt });
    }
    return entries;
  } catch {
    return [];
  }
}

const BookmarkContext = createContext<BookmarkContextValue | null>(null);

export function BookmarkProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<BookmarkEntry[]>(readStoredBookmarks);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage failures; bookmarks still work for this session.
    }
  }, [entries]);

  const bookmarkedPathSet = useMemo(
    () => new Set(entries.map((entry) => entry.path)),
    [entries],
  );

  const isBookmarked = useCallback(
    (path: string) => bookmarkedPathSet.has(path),
    [bookmarkedPathSet],
  );

  const bookmarkPaths = useCallback((paths: string[]) => {
    setEntries((current) => {
      const seen = new Set(current.map((entry) => entry.path));
      const addedAt = Date.now();
      const additions: BookmarkEntry[] = [];
      for (const path of paths) {
        const normalized = path.trim();
        if (!normalized || seen.has(normalized)) continue;
        seen.add(normalized);
        additions.push({ path: normalized, addedAt });
      }
      return additions.length ? [...additions, ...current] : current;
    });
  }, []);

  const unbookmarkPaths = useCallback((paths: string[]) => {
    const removed = new Set(paths.map((path) => path.trim()));
    setEntries((current) =>
      current.filter((entry) => !removed.has(entry.path)),
    );
  }, []);

  const clearBookmarks = useCallback(() => setEntries([]), []);

  const value = useMemo<BookmarkContextValue>(
    () => ({
      entries,
      isBookmarked,
      bookmarkPaths,
      unbookmarkPaths,
      clearBookmarks,
    }),
    [entries, isBookmarked, bookmarkPaths, unbookmarkPaths, clearBookmarks],
  );

  return (
    <BookmarkContext.Provider value={value}>
      {children}
    </BookmarkContext.Provider>
  );
}

export function useBookmarks() {
  const context = useContext(BookmarkContext);
  if (!context) {
    throw new Error("useBookmarks must be used within BookmarkProvider");
  }
  return context;
}
