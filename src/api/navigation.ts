import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  BreadcrumbItem,
  DriveInfo,
  FileItem,
  fsApi,
  StandardFolders,
} from "./fs";

export type NavigationContextValue = {
  currentPath: string;
  standardFolders: StandardFolders | null;
  drives: DriveInfo[];
  activeDrive: DriveInfo | undefined;
  breadcrumbs: BreadcrumbItem[];
  setBreadcrumbs: (breadcrumbs: BreadcrumbItem[]) => void;
  refreshKey: number;
  isReady: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  canGoUp: boolean;
  navigateTo: (targetPath: string) => void;
  goBack: () => void;
  goForward: () => void;
  goUp: () => void;
  refresh: () => void;
  openItem: (item: FileItem) => Promise<void>;
};

const NavigationContext = createContext<NavigationContextValue | null>(null);

export function NavigationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [standardFolders, setStandardFolders] =
    useState<StandardFolders | null>(null);
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isReady, setIsReady] = useState(false);

  const currentPath = history[historyIndex] ?? "";

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    let latestDrives: DriveInfo[] | undefined;

    const loadInitialData = async () => {
      try {
        const unlistenFn = await fsApi
          .listenDrivesChanged((driveList) => {
            latestDrives = driveList;
            if (!disposed) setDrives(driveList);
          })
          .catch(() => undefined);

        if (disposed) {
          unlistenFn?.();
          return;
        }
        unlisten = unlistenFn;

        const [folders, driveList, startupPath] = await Promise.all([
          fsApi.getStandardFolders().catch(() => null),
          fsApi.listDrives().catch(() => [] as DriveInfo[]),
          invoke<string | null>("get_startup_path").catch(() => null),
        ]);
        if (disposed) return;

        setStandardFolders(folders);
        const initialDrives = latestDrives ?? driveList;
        setDrives(initialDrives);
        const initial =
          startupPath ?? folders?.home ?? initialDrives[0]?.mount_point ?? "";
        if (initial) {
          setHistory([initial]);
          setHistoryIndex(0);
        }
      } finally {
        if (!disposed) setIsReady(true);
      }
    };

    void loadInitialData();

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const navigateTo = useCallback(
    (targetPath: string) => {
      if (!targetPath || targetPath === currentPath) return;
      setHistory((prev) => {
        const next = prev.slice(0, historyIndex + 1);
        next.push(targetPath);
        setHistoryIndex(next.length - 1);
        return next;
      });
    },
    [currentPath, historyIndex],
  );

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex >= 0 && historyIndex < history.length - 1;
  const canGoUp = breadcrumbs.length > 1;

  const goBack = useCallback(() => {
    setHistoryIndex((i) => (i > 0 ? i - 1 : i));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIndex((i) => (i >= 0 && i < history.length - 1 ? i + 1 : i));
  }, [history.length]);

  const goUp = useCallback(() => {
    if (breadcrumbs.length > 1) {
      navigateTo(breadcrumbs[breadcrumbs.length - 2].path);
    }
  }, [breadcrumbs, navigateTo]);

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const openItem = useCallback(
    async (item: FileItem) => {
      if (item.is_dir) {
        navigateTo(item.path);
      } else {
        await fsApi.openItem(item.path);
      }
    },
    [navigateTo],
  );
const activeDrive = currentPath
  ? drives
      .filter((drive) => {
        const mountPoint = drive.mount_point.replace(/[\\/]+$/, "");
        const path = currentPath.replace(/[\\/]+$/, "");
        return (
          path === mountPoint ||
          path.startsWith(`${mountPoint}/`) ||
          path.startsWith(`${mountPoint}\\`)
        );
      })
      .sort((a, b) => b.mount_point.length - a.mount_point.length)[0]
  : undefined;
  const value: NavigationContextValue = {
    currentPath,
    standardFolders,
    drives,
    activeDrive,
    breadcrumbs,
    setBreadcrumbs,
    refreshKey,
    isReady,
    canGoBack,
    canGoForward,
    canGoUp,
    navigateTo,
    goBack,
    goForward,
    goUp,
    refresh,
    openItem,
  };

  return React.createElement(NavigationContext.Provider, { value }, children);
}

export function useNavigation(): NavigationContextValue {
  const ctx = useContext(NavigationContext);
  if (!ctx) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return ctx;
}
