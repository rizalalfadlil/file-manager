import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  ContextMenu,
  Dialog,
  DialogOriginRect,
  LinearProgress,
  LoadingIndicator,
  ProgressSnackbar,
  Snackbar,
  TextField,
} from "./components/expressive";
import Showcase from "./Showcase";
import "./App.css";
import Sidebar from "./components/block/Sidebar";
import Items from "./components/block/Items";
import Search from "./components/block/Search";
import {
  ClipboardState,
  FileItem,
  formatBytes,
  fsApi,
  ItemProperties,
} from "./api/fs";
import { NavigationProvider, useNavigation } from "./api/navigation";
import { BookmarkProvider, useBookmarks } from "./api/bookmarks";
import {
  ContextMenuTarget,
  getContextMenuItems,
  loadContextTargetProperties,
  renameContextTarget,
} from "./api/menu";
import {
  deleteItemsToTrash,
  FileOperationCancelledError,
  FileOperationUndo,
  OperationProgress,
  pasteClipboard,
  undoFileOperation,
} from "./api/fileOperations";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { DragDropProvider, DropMode, isInvalidDropTarget } from "./api/dragDrop";
import Settings from "./components/block/Settings";
import { PreferencesProvider, usePreferences } from "./api/preferences";
import Bookmark from "./components/block/Bookmark";
import Trash from "./components/block/Trash";

const joinPath = (parent: string, name: string) => {
  if (!parent) return name;
  const separator = parent.includes("\\") ? "\\" : "/";
  const base = parent.replace(/[\\/]+$/, "");
  if (!base) return `${separator}${name}`;
  return `${base}${separator}${name}`;
};

function AppContent() {
  const { language, t } = usePreferences();
  const {
    currentPath,
    navigateTo,
    openItem,
    refresh,
    goBack,
    goForward,
    goUp,
    isReady,
  } = useNavigation();
  const { isBookmarked, bookmarkPaths, unbookmarkPaths } = useBookmarks();
  const [showExample, setShowExample] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogOrigin, setDialogOrigin] = useState<DialogOriginRect | null>(
    null,
  );
  const [dialogTitle, setDialogTitle] = useState(t("Search Folder"));
  const [file, setFile] = useState<FileItem[]>([]);
  const [clipboard, setClipboard] = useState<ClipboardState | null>(null);
  const [contextTargets, setContextTargets] = useState<ContextMenuTarget[]>([]);
  const [contextMenu, setContextMenu] = useState({
    open: false,
    x: 0,
    y: 0,
    pasteDestination: "",
  });
  const [actionDialogOrigin, setActionDialogOrigin] =
    useState<DialogOriginRect | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [propertiesItems, setPropertiesItems] = useState<
    (
      | {
        target: ContextMenuTarget;
        properties: ItemProperties;
        thumbnail: string | null;
      }
      | { target: ContextMenuTarget; error: string }
    )[]
  >([]);
  const [propertiesLoading, setPropertiesLoading] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    icon?: string;
    actionLabel?: string;
  }>({ open: false, message: "" });
  const [undoAction, setUndoAction] = useState<(() => Promise<void>) | null>(
    null,
  );
  const [progressSnack, setProgressSnack] = useState<{
    open: boolean;
    message: string;
    subMessage?: string;
    progress?: number;
  }>({ open: false, message: "" });
  const operationInProgress = useRef(false);
  const cancelOperation = useRef(false);
  const lastWrittenClipboardKey = useRef<string>("");
  const currentPathRef = useRef<string>(currentPath);
  currentPathRef.current = currentPath;
  const [dropTargetPath, setDropTargetPath] = useState<string | null>(null);
  const [draggingPaths, setDraggingPaths] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FileItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [currentPage, setCurrentPage] = useState<"files" | "settings" | "bookmark" | "trash">("files");

  useEffect(() => {
    document.getElementById("app-splash")?.remove();
  }, []);

  const showSnackbar = (
    message: string,
    icon?: string,
    actionLabel?: string,
    action?: () => Promise<void>,
  ) => {
    setUndoAction(() => action ?? null);
    setSnackbar({ open: true, message, icon, actionLabel });
  };

  const formatTimestamp = (timestamp: number | null | undefined) =>
    timestamp
      ? new Date(timestamp).toLocaleString(language === "id" ? "id-ID" : "en-US")
      : "-";

  const toMenuTarget = (item: FileItem): ContextMenuTarget => ({
    name: item.name,
    path: item.path,
    kind: item.is_dir ? "folder" : "file",
    type: item.type,
    size: item.size,
    modified: item.modified,
  });

  const getSelectedTargets = () => file.map(toMenuTarget);

  const openContextMenu = (
    targets: ContextMenuTarget[],
    pasteDestination: string,
    x: number,
    y: number,
  ) => {
    if (!targets.length && !clipboard?.items.length) return;
    setContextTargets(targets);
    setContextMenu({ open: true, x, y, pasteDestination });
  };

  const openRenameDialog = (targets: ContextMenuTarget[]) => {
    if (targets.length !== 1) return;
    setContextTargets(targets);
    setRenameValue(targets[0].name);
    setActionDialogOrigin(
      contextMenu.open
        ? {
          left: contextMenu.x,
          top: contextMenu.y,
          width: 0,
          height: 0,
        }
        : null,
    );
    setRenameOpen(true);
  };

  const openPropertiesDialog = (targets: ContextMenuTarget[]) => {
    if (!targets.length) return;
    setContextTargets(targets);
    setActionDialogOrigin(
      contextMenu.open
        ? {
          left: contextMenu.x,
          top: contextMenu.y,
          width: 0,
          height: 0,
        }
        : null,
    );
    setPropertiesOpen(true);
  };

  const performOperation = async (
    progressMessage: string,
    successMessage: string,
    icon: string,
    operation: (
      reportProgress: OperationProgress,
      isCancelled: () => boolean,
    ) => Promise<FileOperationUndo>,
  ) => {
    if (operationInProgress.current) {
      showSnackbar(t("Operation already in progress"), "sync");
      return;
    }
    operationInProgress.current = true;
    cancelOperation.current = false;
    setProgressSnack({
      open: true,
      message: progressMessage,
      progress: 0,
      subMessage: t("Preparing..."),
    });
    try {
      const undo = await operation(
        (completed, total) =>
          setProgressSnack({
            open: true,
            message: progressMessage,
            progress: total ? (completed / total) * 100 : 100,
            subMessage: t("{completed} of {total} items", { completed, total }),
          }),
        () => cancelOperation.current,
      );
      refresh();
      setProgressSnack({ open: false, message: "" });
      const canUndo =
        undo.kind !== "delete" ||
        undo.trashIds.length === undo.expectedCount;
      const completedMessage =
        undo.kind === "delete" && !canUndo
          ? `${successMessage} (${t("{count}/{expected} items can be restored", { count: undo.trashIds.length, expected: undo.expectedCount })})`
          : successMessage;
      showSnackbar(
        completedMessage,
        icon,
        canUndo ? t("Cancel") : undefined,
        canUndo
          ? async () => {
            setProgressSnack({
              open: true,
              message: t("Restoring changes..."),
            });
            try {
              await undoFileOperation(undo);
              refresh();
              setSnackbar({
                open: true,
                message: t("Changes were undone"),
                icon: "undo",
              });
            } catch (error) {
              refresh();
              setSnackbar({
                open: true,
                message: t("Undo failed: {error}", { error: String(error) }),
                icon: "error",
              });
            } finally {
              setProgressSnack({ open: false, message: "" });
            }
          }
          : undefined,
      );
    } catch (error) {
      setProgressSnack({ open: false, message: "" });
      refresh();
      if (error instanceof FileOperationCancelledError) {
        showSnackbar(t("Operation cancelled"), "undo");
      } else {
        showSnackbar(t("Operation failed: {error}", { error: String(error) }), "error");
      }
    } finally {
      operationInProgress.current = false;
    }
  };

  const setClipboardOperation = (
    targets: ContextMenuTarget[],
    operation: ClipboardState["operation"],
  ) => {
    if (operationInProgress.current) {
      showSnackbar(t("Wait for the current operation to finish"), "sync");
      return;
    }
    const actionableTargets = targets.filter(
      (target) => target.kind === "file" || target.kind === "folder",
    );
    if (!actionableTargets.length) return;
    const previousClipboard = clipboard;
    const paths = actionableTargets.map((target) => target.path);
    lastWrittenClipboardKey.current = paths.join("|");
    fsApi.writeClipboardFiles(paths).catch(() => { });
    setClipboard({
      operation,
      items: actionableTargets.map((target) => ({
        path: target.path,
        name: target.name,
        is_dir: target.kind === "folder",
      })),
    });
    showSnackbar(
      t(operation === "copy" ? "{count} items copied" : "{count} items cut", {
        count: actionableTargets.length,
      }),
      operation === "copy" ? "content_copy" : "content_cut",
      t("Cancel"),
      async () => setClipboard(previousClipboard),
    );
  };

  const copyItems = (targets: ContextMenuTarget[]) =>
    setClipboardOperation(targets, "copy");
  const cutItems = (targets: ContextMenuTarget[]) =>
    setClipboardOperation(targets, "cut");

  const clearClipboard = () => {
    lastWrittenClipboardKey.current = "";
    setClipboard(null);
    fsApi.clearClipboard().catch((error) =>
      showSnackbar(t("Failed to clear clipboard: {error}", { error }), "error"),
    );
  };

  const pasteItems = (
    destination: string,
    overrideClipboard?: ClipboardState,
  ) => {
    const activeClipboard = overrideClipboard ?? clipboard;
    if (!activeClipboard) return;
    const itemCount = activeClipboard.items.length;
    const operation = activeClipboard.operation;
    void performOperation(
      operation === "copy" ? t("Copying items...") : t("Moving items..."),
      t("{count} items pasted successfully", { count: itemCount }),
      operation === "copy" ? "content_copy" : "content_paste",
      (reportProgress, isCancelled) => {
        return pasteClipboard(activeClipboard, destination, reportProgress, isCancelled)
          .then((undo) => {
            if (operation === "cut" && !overrideClipboard) setClipboard(null);
            return undo;
          });
      },
    );
  };

  const syncSystemClipboardToApp = async (): Promise<ClipboardState | null> => {
    try {
      const files = await fsApi.readClipboardFiles();
      if (!files.length) return null;
      const key = files.join("|");
      if (key !== lastWrittenClipboardKey.current) {
        const externalClip: ClipboardState = {
          operation: "copy",
          items: files.map((p) => ({
            path: p,
            name: p.split(/[\\/]/).pop() || p,
            is_dir: false,
          })),
        };
        setClipboard(externalClip);
        lastWrittenClipboardKey.current = key;
        return externalClip;
      }
    } catch {
      // Ignore system clipboard read failures
    }
    return null;
  };

  useEffect(() => {
    const onFocus = () => {
      void syncSystemClipboardToApp();
    };
    window.addEventListener("focus", onFocus);
    void syncSystemClipboardToApp();
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const handleDropFiles = (
    sources: string[],
    destinationDir: string,
    mode: DropMode,
  ) => {
    if (!sources.length || !destinationDir) return;
    if (isInvalidDropTarget(sources, destinationDir)) {
      showSnackbar(t("Cannot drop a folder into itself"), "error");
      return;
    }
    const dropClipboard: ClipboardState = {
      operation: mode === "copy" ? "copy" : "cut",
      items: sources.map((p) => ({
        path: p,
        name: p.split(/[\\/]/).pop() || p,
        is_dir: false,
      })),
    };
    void performOperation(
      mode === "copy" ? t("Copying items...") : t("Moving items..."),
      mode === "copy"
        ? t("{count} items copied", { count: sources.length })
        : t("{count} items moved", { count: sources.length }),
      mode === "copy" ? "content_copy" : "drive_file_move",
      (reportProgress, isCancelled) =>
        pasteClipboard(dropClipboard, destinationDir, reportProgress, isCancelled),
    );
  };

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    const findDropTargetAt = (pos: { x: number; y: number }): string | null => {
      const dpr = window.devicePixelRatio || 1;
      const lx = pos.x / dpr;
      const ly = pos.y / dpr;
      const elements = document.elementsFromPoint(lx, ly);
      for (const el of elements) {
        if (el instanceof HTMLElement) {
          const dropPath = el.dataset.dropPath ?? el.closest<HTMLElement>("[data-drop-path]")?.dataset.dropPath;
          if (dropPath) return dropPath;
        }
      }
      if (elements.some((el) => el instanceof HTMLElement && el.closest(".items-view"))) {
        return currentPathRef.current || null;
      }
      return null;
    };

    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "enter" || event.payload.type === "over") {
          setDropTargetPath(findDropTargetAt(event.payload.position));
        } else if (event.payload.type === "leave") {
          setDropTargetPath(null);
        } else if (event.payload.type === "drop") {
          const target = findDropTargetAt(event.payload.position);
          setDropTargetPath(null);
          if (target && event.payload.paths.length > 0) {
            handleDropFiles(event.payload.paths, target, "copy");
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => { });

    return () => {
      unlisten?.();
    };
  }, []);

  const deleteSelectedItems = (targets: ContextMenuTarget[]) => {
    const paths = targets
      .filter((target) => target.kind === "file" || target.kind === "folder")
      .map((target) => target.path);
    if (!paths.length) return;
    void performOperation(
      t("Moving items to Trash..."),
      t("{count} items moved to Trash", { count: paths.length }),
      "delete",
      (reportProgress, isCancelled) =>
        deleteItemsToTrash(paths, reportProgress, isCancelled),
    );
  };

  const contextMenuItems = getContextMenuItems(
    contextTargets,
    contextMenu.pasteDestination,
    Boolean(clipboard?.items.length),
    {
      onOpen: (target) => {
        if (target.kind === "file") {
          fsApi.openItem(target.path).catch((error) =>
            showSnackbar(t("Failed to open item: {error}", { error }), "error"),
          );
        } else {
          navigateTo(target.path);
        }
      },
      onOpenWith: (target) => {
        fsApi.openWith(target.path).catch((error) =>
          showSnackbar(t("Failed to open item: {error}", { error }), "error"),
        );
      },
      onRename: openRenameDialog,
      onProperties: openPropertiesDialog,
      onCopy: copyItems,
      onCut: cutItems,
      onBookmark: (targets) =>
        bookmarkPaths(targets.map((target) => target.path)),
      onUnbookmark: (targets) =>
        unbookmarkPaths(targets.map((target) => target.path)),
      onDelete: deleteSelectedItems,
      onPaste: pasteItems,
      onRefresh: refresh,
    },
    t,
    isBookmarked,
  );

  useEffect(() => {
    if (!propertiesOpen || !contextTargets.length) return;
    let cancelled = false;
    setPropertiesLoading(true);
    setPropertiesItems([]);

    loadContextTargetProperties(contextTargets)
      .then((items) => {
        if (cancelled) return;
        setPropertiesItems(items);
      })
      .catch((err) => {
        if (cancelled) return;
        showSnackbar(t("Failed to load properties: {error}", { error: err }), "error");
      })
      .finally(() => {
        if (!cancelled) setPropertiesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [propertiesOpen, contextTargets]);

  const openSelected = () => {
    if (file.length !== 1) return;
    openItem(file[0]);
  };

  const openBookmarkItem = (path: string, isDir: boolean) => {
    if (isDir) {
      navigateTo(path);
      setMobileSidebarOpen(false);
      setCurrentPage("files");
      return;
    }
    fsApi.openItem(path).catch((error) =>
      showSnackbar(t("Failed to open item: {error}", { error }), "error"),
    );
  };

  const pasteIntoCurrentSelection = () =>
    pasteItems(
      file.length === 1 && file[0].is_dir ? file[0].path : currentPath,
    );

  const openSearchDialog = () => {
    setDialogOrigin(null);
    setDialogTitle(t("Search Folder"));
    setSearchQuery("");
    setSearchResults([]);
    setDialogOpen(true);
  };

  const openNewFolderDialog = () => {
    setMobileSidebarOpen(false);
    setNewFolderName("");
    setNewFolderOpen(true);
  };

  const createNewFolder = () => {
    const name = newFolderName.trim();
    if (!name || name === "." || name === ".." || /[\\/]/.test(name)) {
      showSnackbar(t("Invalid folder name"), "error");
      return;
    }
    if (!currentPath || creatingFolder) return;
    setCreatingFolder(true);
    fsApi
      .createFolder(joinPath(currentPath, name))
      .then(() => {
        setNewFolderOpen(false);
        setNewFolderName("");
        refresh();
        showSnackbar(t("Folder created successfully"), "create_new_folder");
      })
      .catch((error) =>
        showSnackbar(t("Failed to create folder: {error}", { error }), "error"),
      )
      .finally(() => setCreatingFolder(false));
  };

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        showExample ||
        dialogOpen ||
        renameOpen ||
        propertiesOpen ||
        newFolderOpen ||
        event.defaultPrevented
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.closest('[role="menu"]') ||
          target.isContentEditable ||
          target.closest("input, textarea, select, [contenteditable='true'], [role='textbox']"))
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      const command = event.ctrlKey || event.metaKey;
      const targets = contextMenu.open
        ? contextTargets
        : getSelectedTargets();
      const actionableTargets = targets.filter(
        (item) => item.kind === "file" || item.kind === "folder",
      );
      const pasteDestination =
        contextMenu.open
          ? contextTargets.length === 1 && contextTargets[0].kind === "folder"
            ? contextTargets[0].path
            : contextMenu.pasteDestination || currentPath
          : file.length === 1 && file[0].is_dir
            ? file[0].path
            : currentPath;

      if (command && key === "k") {
        event.preventDefault();
        openSearchDialog();
      } else if (command && key === "c" && actionableTargets.length) {
        event.preventDefault();
        copyItems(actionableTargets);
      } else if (command && key === "x" && actionableTargets.length) {
        event.preventDefault();
        cutItems(actionableTargets);
      } else if (command && key === "v") {
        event.preventDefault();
        void (async () => {
          const externalClip = await syncSystemClipboardToApp();
          if (externalClip) {
            pasteItems(pasteDestination, externalClip);
          } else if (clipboard?.items.length) {
            pasteItems(pasteDestination);
          }
        })();
      } else if (command && key === "i" && targets.length) {
        event.preventDefault();
        openPropertiesDialog(targets);
      } else if (
        (key === "delete" || key === "del") &&
        actionableTargets.length
      ) {
        event.preventDefault();
        deleteSelectedItems(actionableTargets);
      } else if (key === "f2" && actionableTargets.length === 1) {
        event.preventDefault();
        openRenameDialog(actionableTargets);
      } else if (
        key === "enter" &&
        targets.length === 1 &&
        targets[0].kind !== "location"
      ) {
        event.preventDefault();
        const selected = targets[0];
        if (selected.kind === "file") {
          fsApi.openItem(selected.path).catch((error) =>
            showSnackbar(t("Failed to open item: {error}", { error }), "error"),
          );
        } else {
          navigateTo(selected.path);
          setMobileSidebarOpen(false);
        }
      } else if (
        key === "f5" ||
        (command && key === "r")
      ) {
        event.preventDefault();
        refresh();
      } else if (event.altKey && key === "arrowleft") {
        event.preventDefault();
        goBack();
      } else if (event.altKey && key === "arrowright") {
        event.preventDefault();
        goForward();
      } else if (event.altKey && key === "arrowup") {
        event.preventDefault();
        goUp();
      } else if (key === "`" && currentPath) {
        event.preventDefault();
        fsApi.openTerminal(currentPath).catch((error) =>
          showSnackbar(t("Failed to open terminal: {error}", { error }), "error"),
        );
      } else if (key === "escape" && mobileSidebarOpen) {
        setMobileSidebarOpen(false);
      }
    };

    const handleMouseNavigation = (event: MouseEvent) => {
      if (
        showExample ||
        dialogOpen ||
        renameOpen ||
        propertiesOpen ||
        newFolderOpen ||
        event.defaultPrevented
      ) {
        return;
      }
      if (event.button === 3) {
        event.preventDefault();
        goBack();
      } else if (event.button === 4) {
        event.preventDefault();
        goForward();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    window.addEventListener("auxclick", handleMouseNavigation);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
      window.removeEventListener("auxclick", handleMouseNavigation);
    };
  }, [
    showExample,
    dialogOpen,
    renameOpen,
    propertiesOpen,
    newFolderOpen,
    contextMenu,
    contextTargets,
    currentPath,
    file,
    clipboard,
    mobileSidebarOpen,
    goBack,
    goForward,
    goUp,
    navigateTo,
    refresh,
  ]);

  useEffect(() => {
    if (!dialogOpen || !currentPath) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      fsApi
        .searchDirectory(currentPath, trimmed)
        .then((res) => {
          if (!cancelled) setSearchResults(res);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, dialogOpen, currentPath]);

  const openDialogFrom = (
    e: React.MouseEvent<HTMLElement>,
    title: string,
  ) => {
    const r = e.currentTarget.getBoundingClientRect();
    setDialogOrigin({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    });
    setDialogTitle(title);
    setSearchQuery("");
    setSearchResults([]);
    setDialogOpen(true);
  };

  const state = (): string => {
    if (clipboard?.items.length) {
      if (file.length === 1 && file[0].is_dir) {
        return "Clipboard_Folder";
      } else return "Clipboard";
    }
    if (file.length > 0) {
      if (file.length === 1) {
        return file[0].is_dir ? "Single_Folder" : "Single_File";
      } else if (file.length > 1) {
        if (file.every((f) => f.is_dir)) return "Multiple_Folder";
        if (file.every((f) => !f.is_dir)) return "Multiple_File";
        return "Mixed";
      }
    }
    return "idle";
  };

  const renderPage = {
    "files": (<Items
      setFile={setFile}
      onContextMenu={openContextMenu}
      clipboardAvailable={Boolean(clipboard?.items.length)}
      onCopy={copyItems}
      onCut={cutItems}
      onClearClipboard={clearClipboard}
      onPaste={(destination) =>
        pasteItems(destination ?? currentPath)
      }
      onDelete={deleteSelectedItems}
      showSnackbar={showSnackbar}
    />),
    "settings": <Settings />,
    "bookmark": <Bookmark onOpenItem={openBookmarkItem} />,
    "trash": <Trash />
  }

  return (
    <DragDropProvider
      value={{
        dropTargetPath,
        setDropTargetPath,
        draggingPaths,
        setDraggingPaths,
        handleDropFiles,
      }}
    >
      <div className="select-none" onContextMenu={(e) => e.preventDefault()}>
        {!isReady && (
          <div className="app-loading-screen" role="status" aria-label={t("Loading")}>
            <LoadingIndicator size={56} />
            <span className="md-body-medium app-loading-screen__label">
              {t("Loading")}
            </span>
          </div>
        )}
        <Search
          dialogOpen={dialogOpen}
          setDialogOpen={setDialogOpen}
          dialogOrigin={dialogOrigin}
          dialogTitle={dialogTitle}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          searchResults={searchResults}
          searching={searching}
          navigateTo={navigateTo}
        />
        <ContextMenu
          open={contextMenu.open}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu((menu) => ({ ...menu, open: false }))}
          items={contextMenuItems}
        />
        <ProgressSnackbar
          open={progressSnack.open}
          message={progressSnack.message}
          subMessage={progressSnack.subMessage}
          progress={progressSnack.progress}
          icon="sync"
          actionLabel={t("Cancel operation")}
          onAction={() => {
            cancelOperation.current = true;
          }}
          onClose={() =>
            setProgressSnack((previous) => ({ ...previous, open: false }))
          }
        />
        <Dialog
          open={renameOpen}
          onClose={() => setRenameOpen(false)}
          originRect={actionDialogOrigin}
          title={t("Rename {name}", { name: contextTargets[0]?.name ?? "" })}
          actions={
            <>
              <Button
                onClick={() => {
                  if (contextTargets.length !== 1) return;
                  renameContextTarget(contextTargets[0], renameValue, t)
                    .then(() => {
                      setRenameOpen(false);
                      refresh();
                      showSnackbar(t("Item renamed successfully"), "edit");
                    })
                    .catch((error) =>
                      showSnackbar(t("Failed to rename: {error}", { error }), "error"),
                    );
                }}
              >
                {t("Rename")}
              </Button>
              <Button variant="text" onClick={() => setRenameOpen(false)}>
                {t("Cancel")}
              </Button>
            </>
          }
        >
          <TextField
            label=""
            leadingIcon="edit"
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
          />
        </Dialog>
        <Dialog
          open={newFolderOpen}
          onClose={() => setNewFolderOpen(false)}
          icon="create_new_folder"
          title={t("New Folder")}
          actions={
            <>
              <Button
                onClick={createNewFolder}
                disabled={creatingFolder || !newFolderName.trim()}
              >
                {t("Create")}
              </Button>
              <Button
                variant="text"
                onClick={() => setNewFolderOpen(false)}
              >
                {t("Cancel")}
              </Button>
            </>
          }
        >
          <TextField
            label={t("Folder name")}
            leadingIcon="create_new_folder"
            autoFocus
            value={newFolderName}
            onChange={(event) => setNewFolderName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && newFolderName.trim()) {
                createNewFolder();
              }
            }}
          />
        </Dialog>
        <Dialog
          open={propertiesOpen}
          onClose={() => setPropertiesOpen(false)}
          originRect={actionDialogOrigin}
          title={
            contextTargets.length > 1
              ? t("Properties ({count} items)", { count: contextTargets.length })
              : t("{name} Properties", { name: contextTargets[0]?.name ?? "" })
          }
          maxWidth={720}
          actions={<Button onClick={() => setPropertiesOpen(false)}>{t("OK")}</Button>}
        >
          {propertiesLoading ? (
            <LinearProgress />
          ) : (
            <div className="flex flex-col gap-6 max-h-[60dvh] overflow-y-auto">
              {propertiesItems.map((item) => (
                <section key={item.target.path}>
                  {"error" in item ? (
                    <p className="text-sm text-error">
                      {item.target.name}: {item.error}
                    </p>
                  ) : (
                    <>
                      {item.thumbnail && (
                        <img
                          src={item.thumbnail}
                          alt={item.properties.name}
                          className="w-full h-40 object-contain rounded-md mb-4"
                        />
                      )}
                      <table className="w-full text-sm">
                        <tbody>
                          <tr>
                            <td className="font-semibold pr-4 py-1">{t("Name")}</td>
                            <td className="break-all">{item.properties.name}</td>
                          </tr>
                          <tr>
                            <td className="font-semibold pr-4 py-1">{t("Path")}</td>
                            <td className="break-all">{item.properties.path}</td>
                          </tr>
                          <tr>
                            <td className="font-semibold pr-4 py-1">{t("Type")}</td>
                            <td>
                              {t(
                                item.properties.type === "folder"
                                  ? "Folder"
                                  : `${item.properties.type[0]?.toUpperCase() ?? ""}${item.properties.type.slice(1)}`,
                              )}
                              {item.properties.extension
                                ? ` (.${item.properties.extension})`
                                : ""}
                            </td>
                          </tr>
                          <tr>
                            <td className="font-semibold pr-4 py-1">{t("Size")}</td>
                            <td>
                              {item.properties.is_dir
                                ? t("{count} items", { count: item.properties.item_count ?? 0 })
                                : formatBytes(item.properties.size)}
                            </td>
                          </tr>
                          <tr>
                            <td className="font-semibold pr-4 py-1">{t("Created")}</td>
                            <td>{formatTimestamp(item.properties.created)}</td>
                          </tr>
                          <tr>
                            <td className="font-semibold pr-4 py-1">
                              {t("Last Modified")}
                            </td>
                            <td>{formatTimestamp(item.properties.modified)}</td>
                          </tr>
                          <tr>
                            <td className="font-semibold pr-4 py-1">
                              {t("Permissions")}
                            </td>
                            <td>{item.properties.permissions || "-"}</td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  )}
                </section>
              ))}
            </div>
          )}
        </Dialog>
        <Snackbar
          open={snackbar.open}
          message={snackbar.message}
          icon={snackbar.icon}
          actionLabel={snackbar.actionLabel}
          duration={snackbar.actionLabel ? 8000 : 4000}
          onAction={() => {
            if (undoAction) void undoAction();
          }}
          onClose={() => {
            setUndoAction(null);
            setSnackbar((current) => ({ ...current, open: false }));
          }}
        />
        {showExample ? (
          <Showcase close={() => setShowExample(false)} />
        ) : (
          <div className="background h-dvh select-none flex flex-col">
            <div className="app-layout flex gap-4 h-full grow items-stretch">
              <button
                type="button"
                className={`mobile-sidebar-scrim ${mobileSidebarOpen ? "is-open" : ""}`}
                aria-label={t("Close navigation menu")}
                aria-hidden={!mobileSidebarOpen}
                tabIndex={mobileSidebarOpen ? 0 : -1}
                onClick={() => setMobileSidebarOpen(false)}
              />
              <Sidebar
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                openSettings={() => setCurrentPage("settings")}
                openBookmark={() => setCurrentPage("bookmark")}
                openTrash={() => setCurrentPage("trash")}
                returnHome={() => setCurrentPage("files")}
                state={state()}
                clipboard={clipboard}
                selectedItems={file}
                onCutSelected={() => cutItems(file.map(toMenuTarget))}
                onCopySelected={() => copyItems(file.map(toMenuTarget))}
                onCreateFolder={openNewFolderDialog}
                onDeleteSelected={() =>
                  deleteSelectedItems(file.map(toMenuTarget))
                }
                onPaste={pasteIntoCurrentSelection}
                onOpenSelected={openSelected}
                onContextMenu={(target, x, y) =>
                  openContextMenu([target], target.path, x, y)
                }
              />
              <div className="section grow app-workspace">
                <header className="app-header flex items-center justify-start gap-4 *:truncate">
                  <Button
                    className="app-menu-toggle"
                    icon="menu"
                    shape="icon"
                    variant="tonal"
                    aria-label={t("Open navigation menu")}
                    onClick={() => setMobileSidebarOpen(true)}
                  />
                  <Button
                    icon="search"
                    align="start"
                    variant="tonal"
                    className="app-search-button grow"
                    shortcut="ctrl + k"
                    onClick={(e) => openDialogFrom(e, t("Search Folder"))}
                  >
                    {t("Search this folder")}
                  </Button>
                  <Button
                    className="app-terminal-button"
                    icon="terminal"
                    align="start"
                    shortcut="`"
                    onClick={() =>
                      currentPath &&
                      fsApi.openTerminal(currentPath).catch((error) =>
                        showSnackbar(
                          t("Failed to open terminal: {error}", { error }),
                          "error",
                        ),
                      )
                    }
                  >
                    {t("Terminal")}
                  </Button>
                </header>
                <main
                  className="section grow overflow-hidden app-file-panel"
                  style={{ backgroundColor: "var(--md-sys-color-background)" }}
                >
                  {renderPage[currentPage]}
                </main>
              </div>
            </div>
          </div>
        )}
      </div>
    </DragDropProvider>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <NavigationProvider>
        <BookmarkProvider>
          <AppContent />
        </BookmarkProvider>
      </NavigationProvider>
    </PreferencesProvider>
  );
}
