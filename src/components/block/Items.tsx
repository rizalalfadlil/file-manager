import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AnchorRect,
  Button,
  ButtonGroup,
  DialogOriginRect,
  FloatingToolbar,
  LinearProgress,
  Menu,
  MenuPlacement,
  ScrollArea,
  SplitButton,
} from "../expressive";
import type { OpenWithTarget } from "./OpenWithDialog";
import {
  FileItem,
  formatBytes,
  fsApi,
} from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import NavigationBreadcrumb from "./NavigationBreadcrumb";
import File from "./File";
import HomeCard from "./HomeCard";
import { ContextMenuTarget, isWallpaperImage } from "../../api/menu";
import { useBookmarks } from "../../api/bookmarks";
import { usePreferences } from "../../api/preferences";
import { isInvalidDropTarget, useDragDrop } from "../../api/dragDrop";

type ItemsProps = {
  setFile: React.Dispatch<React.SetStateAction<FileItem[]>>;
  onContextMenu: (
    targets: ContextMenuTarget[],
    pasteDestination: string,
    x: number,
    y: number,
  ) => void;
  clipboardAvailable: boolean;
  onCopy: (targets: ContextMenuTarget[]) => void;
  onCut: (targets: ContextMenuTarget[]) => void;
  onClearClipboard: () => void;
  onPaste: (destination?: string) => void;
  onDelete: (targets: ContextMenuTarget[]) => void;
  onOpenWith?: (target: OpenWithTarget, origin?: DialogOriginRect | null) => void;
  onSetWallpaper?: (target: ContextMenuTarget) => void;
  showSnackbar: (message: string, icon?: string) => void;
};

const appIconCache = new Map<string, string | null>();

export default function Items({
  setFile,
  onContextMenu,
  clipboardAvailable,
  onCopy,
  onCut,
  onClearClipboard,
  onPaste,
  onDelete,
  onOpenWith,
  onSetWallpaper,
  showSnackbar,
}: ItemsProps) {
  const {
    currentPath,
    refreshKey,
    standardFolders,
    setBreadcrumbs: onBreadcrumbsChange,
    openItem,
  } = useNavigation();
  const dragDrop = useDragDrop();
  const dragDropRef = useRef(dragDrop);
  dragDropRef.current = dragDrop;
  const draggingPathsRef = useRef<string[]>([]);
  const externalDragStartedRef = useRef(false);
  const { isBookmarked, bookmarkPaths, unbookmarkPaths } = useBookmarks();
  const { language, t } = usePreferences();
  const tRef = useRef(t);
  tRef.current = t;
  const showSnackbarRef = useRef(showSnackbar);
  showSnackbarRef.current = showSnackbar;
  const DISPLAY_OPTIONS: {
    value: "list" | "grid";
    icon: string;
    ariaLabel: string;
  }[] = [
    { value: "list", icon: "view_list", ariaLabel: t("List view") },
    { value: "grid", icon: "view_module", ariaLabel: t("Grid view") },
  ];

  const [items, setItems] = useState<FileItem[]>([]);
  const [folderName, setFolderName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [descending, setDescending] = useState(false);
  const [thumbnails, setThumbnails] = useState<Record<string, string | null>>(
    {},
  );
  const [appIcons, setAppIcons] = useState<Record<string, string | null>>({});

  useEffect(() => {
    const uniqueExts = Array.from(
      new Set(
        items
          .filter((item) => !item.is_dir && item.extension)
          .map((item) => item.extension!.toLowerCase()),
      ),
    );
    const missing = uniqueExts.filter((ext) => !appIconCache.has(ext));
    if (missing.length === 0) {
      if (uniqueExts.length > 0) {
        setAppIcons((prev) => {
          const next = { ...prev };
          let changed = false;
          for (const ext of uniqueExts) {
            const val = appIconCache.get(ext) ?? null;
            if (next[ext] !== val) {
              next[ext] = val;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
      return;
    }

    let cancelled = false;
    fsApi
      .getFileAppIcons(missing)
      .then((res) => {
        if (cancelled) return;
        for (const ext of missing) {
          appIconCache.set(ext, res[ext] ?? null);
        }
        setAppIcons((prev) => {
          const next = { ...prev };
          for (const ext of missing) {
            next[ext] = res[ext] ?? null;
          }
          return next;
        });
      })
      .catch(() => {
        // Ignore icon extraction errors and keep Material icon fallback
      });

    return () => {
      cancelled = true;
    };
  }, [items]);
  const thumbRequestedRef = useRef<Set<string>>(new Set());
  const thumbQueueRef = useRef<string[]>([]);
  const thumbActiveRef = useRef<number>(0);
  const thumbPendingUpdatesRef = useRef<Record<string, string | null>>({});
  const thumbFlushTimerRef = useRef<number | null>(null);
  const currentPathRef = useRef<string>(currentPath);
  currentPathRef.current = currentPath;

  const [selectedFile, setSelectedFile] = useState<string[]>([]);
  const selectionAnchorRef = useRef<string | null>(null);
  const [anchoredMenu, setAnchoredMenu] = useState<{
    open: boolean;
    rect: AnchorRect | null;
    placement: MenuPlacement;
  }>({ open: false, rect: null, placement: "bottom-start" });
  const openAnchoredMenu = (
    e: React.MouseEvent<HTMLElement>,
    placement: MenuPlacement,
  ) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAnchoredMenu({
      open: true,
      rect: {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      },
      placement,
    });
  };

  const [filterBy, setFilterBy] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"name" | "size" | "modified" | null>(
    null,
  );
  const showBottomToolbar = selectedFile.length > 0;
  const [selectMode, setSelectMode] = useState(false);
  const [display, setPalette] = useState<"list" | "grid">("list");

  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);
  const [gridCols, setGridCols] = useState(() => {
    if (typeof window === "undefined") return 1;
    const w = window.innerWidth;
    if (w >= 1536) return 6;
    if (w >= 1280) return 4;
    if (w >= 1024) return 3;
    if (w >= 768) return 2;
    return 1;
  });
  const [measuredRowHeight, setMeasuredRowHeight] = useState<{
    list: number;
    grid: number;
  }>({ list: 44, grid: 260 });

  useEffect(() => {
    if (!currentPath) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setSelectedFile([]);
    setScrollTop(0);
    thumbQueueRef.current = [];
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTop = 0;
    }

    fsApi
      .listDirectory(currentPath)
      .then((listing) => {
        if (cancelled) return;
        setItems(listing.items);
        setFolderName(listing.name);
        onBreadcrumbsChange(listing.breadcrumbs);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(String(err));
        setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentPath, refreshKey]);

  // Track viewport size and responsive grid columns
  useEffect(() => {
    const el = scrollViewportRef.current;
    const updateMetrics = () => {
      if (el) {
        setViewportHeight(el.clientHeight || 600);
      }
      const w = window.innerWidth;
      const nextCols =
        w >= 1536 ? 6 : w >= 1280 ? 4 : w >= 1024 ? 3 : w >= 768 ? 2 : 1;
      setGridCols(nextCols);
    };
    updateMetrics();
    const ro = el ? new ResizeObserver(updateMetrics) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener("resize", updateMetrics);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateMetrics);
    };
  }, []);

  const selectedSet = useMemo(() => new Set(selectedFile), [selectedFile]);
  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );

  const openTargetItem = useCallback(
    (item: FileItem) => {
      openItem(item).catch((err) => {
        showSnackbar(t("Failed to open file: {error}", { error: err }), "error");
      });
    },
    [openItem, showSnackbar, t],
  );

  const handleDragStartItem = useCallback(
    (event: React.DragEvent<HTMLElement>, file: FileItem) => {
      const paths = selectedSet.has(file.id)
        ? items.filter((f) => selectedSet.has(f.id)).map((f) => f.path)
        : [file.path];
      event.dataTransfer.setData("application/x-fm-paths", JSON.stringify(paths));
      event.dataTransfer.setData("text/plain", paths.join("\n"));
      event.dataTransfer.effectAllowed = "copyMove";
      draggingPathsRef.current = paths;
      externalDragStartedRef.current = false;
      dragDrop?.setDraggingPaths(paths);
    },
    [dragDrop, items, selectedSet],
  );

  const handleDragEndItem = useCallback(() => {
    draggingPathsRef.current = [];
    dragDrop?.setDraggingPaths([]);
    dragDrop?.setDropTargetPath(null);
  }, [dragDrop]);

  const handleDragOverFolder = useCallback(
    (event: React.DragEvent<HTMLElement>, folder: FileItem) => {
      if (!folder.is_dir) return;
      const dragging = dragDrop?.draggingPaths ?? [];
      if (dragging.length > 0 && isInvalidDropTarget(dragging, folder.path)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = event.ctrlKey ? "copy" : "move";
      if (dragDrop?.dropTargetPath !== folder.path) {
        dragDrop?.setDropTargetPath(folder.path);
      }
    },
    [dragDrop],
  );

  const handleDragLeaveFolder = useCallback(
    (_event: React.DragEvent<HTMLElement>, folder: FileItem) => {
      if (dragDrop?.dropTargetPath === folder.path) {
        dragDrop?.setDropTargetPath(null);
      }
    },
    [dragDrop],
  );

  const handleDropOnFolder = useCallback(
    (event: React.DragEvent<HTMLElement>, folder: FileItem) => {
      if (!folder.is_dir) return;
      const raw = event.dataTransfer.getData("application/x-fm-paths");
      if (!raw) return;
      event.preventDefault();
      event.stopPropagation();
      draggingPathsRef.current = [];
      dragDrop?.setDropTargetPath(null);
      dragDrop?.setDraggingPaths([]);
      try {
        const sources = JSON.parse(raw) as string[];
        if (Array.isArray(sources) && sources.length > 0) {
          dragDrop?.handleDropFiles(
            sources,
            folder.path,
            event.ctrlKey ? "copy" : "move",
          );
        }
      } catch {
        // Ignore malformed drag payload
      }
    },
    [dragDrop],
  );

  // Start a native file drag when the in-app drag crosses the webview boundary.
  useEffect(() => {
    const handleDocDragLeave = (event: DragEvent) => {
      const paths = draggingPathsRef.current;
      const leavingWindow =
        event.relatedTarget === null &&
        (event.clientX <= 0 ||
          event.clientY <= 0 ||
          event.clientX >= document.documentElement.clientWidth ||
          event.clientY >= document.documentElement.clientHeight);
      if (!leavingWindow || paths.length === 0 || externalDragStartedRef.current) return;

      externalDragStartedRef.current = true;
      const pathsToDrag = [...paths];
      draggingPathsRef.current = [];
      dragDropRef.current?.setDraggingPaths([]);
      dragDropRef.current?.setDropTargetPath(null);
      fsApi
        .startExternalDrag(pathsToDrag)
        .catch((error) => {
          showSnackbarRef.current(
            tRef.current("Failed to drag file: {error}", {
              error: String(error),
            }),
            "error",
          );
        })
        .finally(() => {
          externalDragStartedRef.current = false;
        });
    };

    window.addEventListener("dragleave", handleDocDragLeave, true);
    return () => window.removeEventListener("dragleave", handleDocDragLeave, true);
  }, []);

  const toContextTarget = useCallback(
    (item: FileItem): ContextMenuTarget => ({
      name: item.name,
      path: item.path,
      kind: item.is_dir ? "folder" : "file",
      type: item.type,
      size: item.size,
      modified: item.modified,
    }),
    [],
  );

  const filteredFileList = useMemo(() => {
    if (!filterBy) return items;
    return items.filter((file) => file.type === filterBy);
  }, [items, filterBy]);

  const sortedFileList = useMemo(() => {
    if (!sortBy) return filteredFileList;
    return [...filteredFileList].sort((a, b) => {
      if (descending) {
        if (sortBy === "name") return b.name.localeCompare(a.name);
        if (sortBy === "size") return b.size - a.size;
        if (sortBy === "modified") return (b.modified ?? 0) - (a.modified ?? 0);
      } else {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "size") return a.size - b.size;
        if (sortBy === "modified") return (a.modified ?? 0) - (b.modified ?? 0);
      }
      return 0;
    });
  }, [filteredFileList, sortBy, descending]);

  const cols = display === "grid" ? gridCols : 1;
  const rowHeight = display === "grid" ? measuredRowHeight.grid : measuredRowHeight.list;
  const totalRows = Math.ceil(sortedFileList.length / cols);
  const listOffsetTop = listContainerRef.current?.offsetTop ?? 0;
  const relativeScrollTop = Math.max(0, scrollTop - listOffsetTop);
  const overscanRows = 4;
  const startRow = Math.max(0, Math.floor(relativeScrollTop / rowHeight) - overscanRows);
  const endRow = Math.min(
    totalRows,
    Math.ceil((relativeScrollTop + viewportHeight) / rowHeight) + overscanRows,
  );
  const visibleItems = useMemo(
    () => sortedFileList.slice(startRow * cols, endRow * cols),
    [sortedFileList, startRow, endRow, cols],
  );
  const topSpacerHeight = startRow * rowHeight;
  const bottomSpacerHeight = Math.max(0, (totalRows - endRow) * rowHeight);

  // Measure actual first item row height for accurate virtualization
  useEffect(() => {
    const el = firstItemRef.current;
    if (!el || visibleItems.length === 0) return;
    const h = el.getBoundingClientRect().height + 8; // include gap-2 (8px)
    if (h > 10) {
      setMeasuredRowHeight((prev) =>
        Math.abs(prev[display] - h) > 2 ? { ...prev, [display]: h } : prev,
      );
    }
  }, [display, visibleItems.length, gridCols]);

  const flushThumbnails = useCallback(() => {
    thumbFlushTimerRef.current = null;
    const updates = thumbPendingUpdatesRef.current;
    if (Object.keys(updates).length === 0) return;
    thumbPendingUpdatesRef.current = {};
    setThumbnails((prev) => ({ ...prev, ...updates }));
  }, []);

  const pumpThumbnailQueue = useCallback(() => {
    const MAX_CONCURRENCY = 4;
    const activePathAtStart = currentPathRef.current;

    while (
      thumbActiveRef.current < MAX_CONCURRENCY &&
      thumbQueueRef.current.length > 0
    ) {
      const nextPath = thumbQueueRef.current.shift()!;
      if (thumbRequestedRef.current.has(nextPath)) {
        continue;
      }
      thumbRequestedRef.current.add(nextPath);
      thumbActiveRef.current += 1;

      fsApi
        .getThumbnail(nextPath, 256)
        .then((thumb) => {
          if (currentPathRef.current === activePathAtStart) {
            thumbPendingUpdatesRef.current[nextPath] = thumb;
          }
        })
        .catch(() => {
          if (currentPathRef.current === activePathAtStart) {
            thumbPendingUpdatesRef.current[nextPath] = null;
          }
        })
        .finally(() => {
          thumbActiveRef.current -= 1;
          if (thumbFlushTimerRef.current === null) {
            thumbFlushTimerRef.current = window.setTimeout(flushThumbnails, 50);
          }
          pumpThumbnailQueue();
        });
    }
  }, [flushThumbnails]);

  useEffect(() => {
    return () => {
      if (thumbFlushTimerRef.current !== null) {
        window.clearTimeout(thumbFlushTimerRef.current);
      }
    };
  }, []);

  // Prioritize thumbnails for currently visible image items in grid view
  useEffect(() => {
    if (display !== "grid") return;
    const visibleImagePaths = visibleItems
      .filter((item) => item.type === "image")
      .map((item) => item.path);

    if (visibleImagePaths.length === 0) return;

    const visibleSet = new Set(visibleImagePaths);
    // Keep any already-queued items that are still visible at the front, drop off-screen queued items
    const existingVisible = thumbQueueRef.current.filter((p) => visibleSet.has(p));
    const existingSet = new Set(existingVisible);
    const newlyVisible: string[] = [];

    for (const path of visibleImagePaths) {
      if (!thumbRequestedRef.current.has(path) && !existingSet.has(path)) {
        newlyVisible.push(path);
      }
    }

    if (newlyVisible.length > 0 || existingVisible.length !== thumbQueueRef.current.length) {
      thumbQueueRef.current = [...newlyVisible, ...existingVisible];
      pumpThumbnailQueue();
    }
  }, [display, visibleItems, pumpThumbnailQueue]);

  const handleFileClick = useCallback(
    (
      event: React.MouseEvent<HTMLElement>,
      fileId: string,
      isContextMenu?: boolean,
    ) => {
      event.stopPropagation();
      if (event.shiftKey) {
        const anchorId = selectionAnchorRef.current ?? selectedFile[0] ?? fileId;
        const anchorIndex = sortedFileList.findIndex((file) => file.id === anchorId);
        const targetIndex = sortedFileList.findIndex((file) => file.id === fileId);
        if (anchorIndex >= 0 && targetIndex >= 0) {
          const start = Math.min(anchorIndex, targetIndex);
          const end = Math.max(anchorIndex, targetIndex);
          setSelectedFile(
            sortedFileList.slice(start, end + 1).map((file) => file.id),
          );
        } else {
          setSelectedFile([fileId]);
          selectionAnchorRef.current = fileId;
        }
        setSelectMode(true);
      } else if (selectMode || event.ctrlKey) {
        if (event.ctrlKey) setSelectMode(true);
        setSelectedFile((prev) =>
          prev.includes(fileId)
            ? !isContextMenu
              ? prev.filter((id) => id !== fileId)
              : prev
            : [...prev, fileId],
        );
        selectionAnchorRef.current = fileId;
      } else {
        setSelectedFile([fileId]);
        selectionAnchorRef.current = fileId;
      }
      if (isContextMenu) {
        event.preventDefault();
        const item = itemsById.get(fileId);
        if (item) {
          const selectedItems = selectedSet.has(fileId)
            ? items.filter((file) => selectedSet.has(file.id))
            : [item];
          setSelectedFile(selectedItems.map((file) => file.id));
          onContextMenu(
            selectedItems.map(toContextTarget),
            currentPath,
            event.clientX,
            event.clientY,
          );
        }
      }
    },
    [
      currentPath,
      items,
      itemsById,
      onContextMenu,
      selectMode,
      selectedFile,
      selectedSet,
      sortedFileList,
      toContextTarget,
    ],
  );

  const invertSelection = () => {
    setSelectedFile((prev) => {
      const prevSet = new Set(prev);
      return items.filter((f) => !prevSet.has(f.id)).map((f) => f.id);
    });
  };

  const cycleSortOptions = () => {
    if (sortBy === null) {
      setSortBy("name");
    } else if (sortBy === "name") {
      setSortBy("size");
    } else if (sortBy === "size") {
      setSortBy("modified");
    } else {
      setSortBy(null);
    }
  };

  const trailingText = useCallback(
    (value: string | number | null | undefined): React.ReactNode => {
      if (sortBy === "name" && typeof value === "string") {
        return value.charAt(0).toLocaleUpperCase();
      } else if (sortBy === "size" && typeof value === "number") {
        return value > 0 ? formatBytes(value) : "-";
      } else if (sortBy === "modified" && typeof value === "number") {
        return new Date(value).toLocaleDateString(
          language === "id" ? "id-ID" : "en-US",
        );
      }
      return null;
    },
    [sortBy, language],
  );

  useEffect(() => {
    if (selectedFile.length === 0) {
      setSelectMode(false);
    }
    setFile(items.filter((f) => selectedFile.includes(f.id)));
  }, [selectedFile, items]);

  useEffect(() => {
    const handleSelectionShortcut = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [contenteditable='true'], [role='textbox']"))
      ) {
        return;
      }

      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (command && key === "a" && items.length > 0) {
        event.preventDefault();
        setSelectMode(true);
        setSelectedFile(items.map((item) => item.id));
        selectionAnchorRef.current = items[0].id;
      } else if (
        command &&
        key === "d" &&
        selectMode &&
        selectedFile.length === items.length
      ) {
        event.preventDefault();
        setSelectedFile([]);
        selectionAnchorRef.current = null;
      }
    };

    window.addEventListener("keydown", handleSelectionShortcut);
    return () => window.removeEventListener("keydown", handleSelectionShortcut);
  }, [items, selectMode, selectedFile.length]);

  const iconMap: Record<string, string> = {
    folder: "folder",
    document: "insert_drive_file",
    spreadsheet: "table",
    presentation: "co_present",
    image: "image",
    video: "video_file",
    audio: "audio_file",
    archive: "folder_zip",
    text: "text_snippet",
    code: "code",
    executable: "terminal",
    other: "draft",
  };

  const typeColorMap: Record<string, string> = {
    folder: "#f59e0b",
    document: "#3b82f6",
    spreadsheet: "#10b981",
    presentation: "#f97316",
    image: "#ec4899",
    video: "#8b5cf6",
    audio: "#06b6d4",
    archive: "#a855f7",
    text: "#64748b",
    code: "#14b8a6",
    executable: "#ef4444",
    other: "var(--md-sys-color-on-surface-variant)",
  };

  const selectedItem = selectedFile[0]
    ? items.find((f) => f.id === selectedFile[0])
    : undefined;
  const selectedBookmarkPaths = items
    .filter((item) => selectedSet.has(item.id))
    .map((item) => item.path);
  const allSelectedBookmarked =
    selectedBookmarkPaths.length > 0 &&
    selectedBookmarkPaths.every((path) => isBookmarked(path));
  const bookmarkActionLabel = allSelectedBookmarked
    ? t("Remove Bookmark")
    : t("Bookmark");

  const isHomeFolder =
    Boolean(standardFolders?.home) && currentPath === standardFolders?.home;

  return (
    <div
      className={`items-view flex flex-col gap-4 h-full min-h-0 rounded-xl transition-colors ${
        dragDrop?.dropTargetPath === currentPath
          ? "ring-2 ring-[var(--md-sys-color-primary)] bg-[color-mix(in_srgb,var(--md-sys-color-primary)_6%,transparent)]"
          : ""
      }`}
      data-drop-path={currentPath}
      onClick={() => setSelectedFile([])}
      onContextMenu={(event) => {
        onContextMenu([], currentPath, event.clientX, event.clientY);
      }}
    >
      <Menu
        open={anchoredMenu.open}
        anchorRect={anchoredMenu.rect}
        placement={anchoredMenu.placement}
        onClose={() => setAnchoredMenu((m) => ({ ...m, open: false }))}
        items={Object.keys(iconMap).map((ic) => ({
          id: ic,
          label: t(
            ic === "folder"
              ? "Folder"
              : `${ic.charAt(0).toUpperCase()}${ic.slice(1)}`,
          ),
          icon: iconMap[ic],
          selected: ic === filterBy,
          onSelect: () =>
            filterBy === ic ? setFilterBy(null) : setFilterBy(ic),
        }))}
      />
      <FloatingToolbar
        visible={showBottomToolbar || clipboardAvailable}
        floating
        variant="vibrant"
        items={[
          {
            id: "open",
            icon: "open_in_new",
            ariaLabel: t("Open"),
            disabled: selectedFile.length !== 1,
            onClick: () => {
              if (selectedItem) {
                openTargetItem(selectedItem);
              }
            },
          },
          {
            id: "open-with",
            icon: "open_with",
            ariaLabel: t("Open with..."),
            disabled: selectedFile.length !== 1,
            onClick: () => {
              if (selectedItem) {
                onOpenWith?.({
                  name: selectedItem.name,
                  path: selectedItem.path,
                  isDir: selectedItem.is_dir,
                });
              }
            },
          },
          ...(selectedItem && onSetWallpaper && isWallpaperImage(toContextTarget(selectedItem))
            ? [
              {
                id: "set-wallpaper",
                icon: "wallpaper",
                ariaLabel: t("Set as Wallpaper"),
                onClick: () => {
                  onSetWallpaper(toContextTarget(selectedItem));
                },
              },
            ]
            : []),
          {
            id: "bookmark",
            icon: allSelectedBookmarked ? "bookmark_remove" : "bookmark_add",
            ariaLabel: bookmarkActionLabel,
            active: allSelectedBookmarked,
            disabled: selectedFile.length === 0,
            onClick: () =>
              allSelectedBookmarked
                ? unbookmarkPaths(selectedBookmarkPaths)
                : bookmarkPaths(selectedBookmarkPaths),
          },
          {
            id: "copy",
            icon: "content_copy",
            ariaLabel: t("Copy"),
            disabled: selectedFile.length === 0,
            onClick: () =>
              onCopy(items.filter((item) => selectedFile.includes(item.id)).map(toContextTarget)),
          },
          {
            id: "cut",
            icon: "content_cut",
            ariaLabel: t("Cut"),
            disabled: selectedFile.length === 0,
            onClick: () =>
              onCut(items.filter((item) => selectedFile.includes(item.id)).map(toContextTarget)),
          },
          ...(clipboardAvailable
            ? [
              {
                id: "paste",
                icon: "content_paste",
                ariaLabel:
                  selectedFile.length === 1 && selectedItem?.is_dir
                    ? t("Paste Into Folder")
                    : t("Paste Here"),
                onClick: () =>
                  onPaste(
                    selectedFile.length === 1 && selectedItem?.is_dir
                      ? selectedItem.path
                      : currentPath,
                  ),
              },
            ]
            : []),
          {
            id: "delete",
            icon: "delete",
            ariaLabel: t("Delete"),
            disabled: selectedFile.length === 0,
            onClick: () =>
              onDelete(items.filter((item) => selectedFile.includes(item.id)).map(toContextTarget)),
          },
        ]}
        fab={{
          icon: "close",
          tone: "secondary",
          onClick: () => {
            setSelectedFile([]);
            if (clipboardAvailable) onClearClipboard();
          },
        }}
      />
      <NavigationBreadcrumb />
      <div className="items-toolbar-row grid xl:flex items-center justify-between">
        <h3 className="items-folder-title md-title-large">{folderName || t("Home")}</h3>
        <div className="items-view-controls flex gap-2 items-center">
          <SplitButton
            icon="sort"
            size="sm"
            variant={sortBy ? "filled" : "tonal"}
            onPrimaryClick={cycleSortOptions}
            label={sortBy ? t(`${sortBy[0].toUpperCase()}${sortBy.slice(1)}`) : t("Sort")}
            menuIcon={descending ? "arrow_downward" : "arrow_upward"}
            onMenuClick={() => { setDescending(!descending); !sortBy && cycleSortOptions()}}
          >

          </SplitButton>
          <div className="flex items-center gap-2">
            <Button
              icon="filter_alt"
              variant={filterBy ? "filled" : "tonal"}
              onClick={(e) => openAnchoredMenu(e, "bottom-end")}
            >
              {filterBy
                ? t(
                  filterBy === "folder"
                    ? "Folder"
                    : `${filterBy[0].toUpperCase()}${filterBy.slice(1)}`,
                )
                : t("Filter")}
            </Button>
            <ButtonGroup
              options={DISPLAY_OPTIONS}
              value={display}
              onChange={(val) => {
                setPalette(val as "list" | "grid");
                setScrollTop(0);
                if (scrollViewportRef.current) {
                  scrollViewportRef.current.scrollTop = 0;
                }
              }}
            />
          </div>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {selectMode && (
          <motion.div
            key="selection-toolbar"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="items-selection-toolbar px-8 py-4 flex items-center gap-4"
            onClick={(event) => event.stopPropagation()}
            style={{
              color: "var(--md-sys-color-on-surface-variant)",
              backgroundColor: "var(--md-sys-color-surface-variant)",
              borderRadius: "var(--md-sys-shape-corner-large)",
            }}
          >
            <Button
              icon="close"
              shape="icon"
              variant="text"
              size="xs"
              onClick={() => {
                setSelectMode(false);
                setSelectedFile([]);
              }}
            />
            <span>{t("{count} items selected", { count: selectedFile.length })}</span>
            <span className="grow" />
            <Button
              shortcut={selectedFile.length === items.length ? "ctrl + d" : "ctrl a"}
              size="xs"
              onClick={() =>
                selectedFile.length < items.length
                  ? setSelectedFile(items.map((f) => f.id))
                  : setSelectedFile([])
              }
            >
              {selectedFile.length === items.length
                ? t("Deselect All")
                : t("Select All")}
            </Button>
            <Button size="xs" onClick={invertSelection}>{t("Invert Selection")}</Button>
          </motion.div>
        )}
      </AnimatePresence>
      <hr
        style={{ borderColor: "var(--md-sys-color-surface-container-high)" }}
      />
      <ScrollArea
        viewportRef={scrollViewportRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="items-scroll flex flex-col gap-4 h-full overflow-x-visible min-h-0"
      >
        <AnimatePresence initial={false}>
          {loading && (
            <motion.div
              key="directory-loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <LinearProgress />
            </motion.div>
          )}
          {errorMsg && (
            <motion.div
              key="directory-error"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="p-4 text-sm opacity-80"
            >
              {errorMsg}
            </motion.div>
          )}
          {isHomeFolder && (
            <motion.div
              key="home-card"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <HomeCard />
            </motion.div>
          )}
        </AnimatePresence>
        {!loading && !errorMsg && sortedFileList.length === 0 ? (
          <div className="flex items-center justify-center py-12 opacity-60 text-sm">
            {t("Folder is empty")}
          </div>
        ) : (
          <div ref={listContainerRef} className="p-4">
            {topSpacerHeight > 0 && (
              <div style={{ height: topSpacerHeight }} aria-hidden="true" />
            )}
            <div
              className={`grid h-auto min-h-0 ${display === "grid" ? "gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6" : "gap-1"}`}
            >
              {visibleItems.map((file, idx) => (
                <div
                  key={file.path}
                  ref={idx === 0 ? firstItemRef : undefined}
                  className="items-file-entry"
                >
                  <File
                    file={file}
                    index={startRow * cols + idx}
                    totalCount={sortedFileList.length}
                    columns={cols}
                    thumbnail={thumbnails[file.path]}
                    appIcon={
                      !file.is_dir && file.extension
                        ? appIcons[file.extension.toLowerCase()] ?? null
                        : null
                    }
                    isSelected={selectedSet.has(file.id)}
                    isBookmarked={isBookmarked(file.path)}
                    isDropTarget={file.is_dir && dragDrop?.dropTargetPath === file.path}
                    sortBy={sortBy}
                    trailingText={trailingText}
                    iconMap={iconMap}
                    iconColor={typeColorMap[file.type] ?? typeColorMap.other}
                    handleFileClick={handleFileClick}
                    handleFileDoubleClick={openTargetItem}
                    onDragStartItem={handleDragStartItem}
                    onDragEndItem={handleDragEndItem}
                    onDragOverFolder={handleDragOverFolder}
                    onDragLeaveFolder={handleDragLeaveFolder}
                    onDropOnFolder={handleDropOnFolder}
                    display={display}
                  />
                </div>
              ))}
            </div>
            {bottomSpacerHeight > 0 && (
              <div style={{ height: bottomSpacerHeight }} aria-hidden="true" />
            )}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
