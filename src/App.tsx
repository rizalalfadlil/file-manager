import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  ContextMenu,
  Dialog,
  DialogOriginRect,
  LinearProgress,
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

function AppContent() {
  const { currentPath, navigateTo, openItem, refresh } = useNavigation();
  const [showExample, setShowExample] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogOrigin, setDialogOrigin] = useState<DialogOriginRect | null>(
    null,
  );
  const [dialogTitle, setDialogTitle] = useState("Search Folder");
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

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FileItem[]>([]);
  const [searching, setSearching] = useState(false);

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
    timestamp ? new Date(timestamp).toLocaleString() : "-";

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

  const setActionDialogOriginFromContext = () => {
    setActionDialogOrigin({
      left: contextMenu.x,
      top: contextMenu.y,
      width: 0,
      height: 0,
    });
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
      showSnackbar("Operasi lain sedang berjalan", "sync");
      return;
    }
    operationInProgress.current = true;
    cancelOperation.current = false;
    setProgressSnack({
      open: true,
      message: progressMessage,
      progress: 0,
      subMessage: "Menyiapkan...",
    });
    try {
      const undo = await operation(
        (completed, total) =>
          setProgressSnack({
            open: true,
            message: progressMessage,
            progress: total ? (completed / total) * 100 : 100,
            subMessage: `${completed} dari ${total} item`,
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
          ? `${successMessage} (${undo.trashIds.length}/${undo.expectedCount} item dapat dipulihkan)`
          : successMessage;
      showSnackbar(
        completedMessage,
        icon,
        canUndo ? "Batal" : undefined,
        canUndo
          ? async () => {
            setProgressSnack({
              open: true,
              message: "Mengembalikan perubahan...",
            });
            try {
              await undoFileOperation(undo);
              refresh();
              setSnackbar({
                open: true,
                message: "Perubahan berhasil dibatalkan",
                icon: "undo",
              });
            } catch (error) {
              refresh();
              setSnackbar({
                open: true,
                message: `Gagal membatalkan: ${error}`,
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
        showSnackbar("Operasi dibatalkan", "undo");
      } else {
        showSnackbar(`Operasi gagal: ${error}`, "error");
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
      showSnackbar("Tunggu operasi yang sedang berjalan selesai", "sync");
      return;
    }
    const actionableTargets = targets.filter(
      (target) => target.kind === "file" || target.kind === "folder",
    );
    if (!actionableTargets.length) return;
    const previousClipboard = clipboard;
    setClipboard({
      operation,
      items: actionableTargets.map((target) => ({
        path: target.path,
        name: target.name,
        is_dir: target.kind === "folder",
      })),
    });
    showSnackbar(
      `${actionableTargets.length} item ${operation === "copy" ? "disalin" : "dipotong"}`,
      operation === "copy" ? "content_copy" : "content_cut",
      "Batal",
      async () => setClipboard(previousClipboard),
    );
  };

  const copyItems = (targets: ContextMenuTarget[]) =>
    setClipboardOperation(targets, "copy");
  const cutItems = (targets: ContextMenuTarget[]) =>
    setClipboardOperation(targets, "cut");

  const pasteItems = (destination: string) => {
    if (!clipboard) return;
    const itemCount = clipboard.items.length;
    const operation = clipboard.operation;
    void performOperation(
      operation === "copy" ? "Menyalin item..." : "Memindahkan item...",
      `${itemCount} item berhasil ditempel`,
      operation === "copy" ? "content_copy" : "content_paste",
      (reportProgress, isCancelled) => {
        return pasteClipboard(clipboard, destination, reportProgress, isCancelled)
          .then((undo) => {
            if (operation === "cut") setClipboard(null);
            return undo;
          });
      },
    );
  };

  const deleteSelectedItems = (targets: ContextMenuTarget[]) => {
    const paths = targets
      .filter((target) => target.kind === "file" || target.kind === "folder")
      .map((target) => target.path);
    if (!paths.length) return;
    void performOperation(
      "Memindahkan item ke Sampah...",
      `${paths.length} item dipindahkan ke Sampah`,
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
            showSnackbar(`Gagal membuka item: ${error}`, "error"),
          );
        } else {
          navigateTo(target.path);
        }
      },
      onRename: (targets) => {
        setContextTargets(targets);
        setRenameValue(targets[0].name);
        setActionDialogOriginFromContext();
        setRenameOpen(true);
      },
      onProperties: (targets) => {
        setContextTargets(targets);
        setActionDialogOriginFromContext();
        setPropertiesOpen(true);
      },
      onCopy: copyItems,
      onCut: cutItems,
      onDelete: deleteSelectedItems,
      onPaste: pasteItems,
    },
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
        showSnackbar(`Gagal memuat properti: ${err}`, "error");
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
  const toMenuTarget = (item: FileItem): ContextMenuTarget => ({
    name: item.name,
    path: item.path,
    kind: item.is_dir ? "folder" : "file",
    type: item.type,
    size: item.size,
    modified: item.modified,
  });
  const pasteIntoCurrentSelection = () =>
    pasteItems(
      file.length === 1 && file[0].is_dir ? file[0].path : currentPath,
    );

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

  return (
    <div onContextMenu={(e) => e.preventDefault()}>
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
        actionLabel="Batalkan"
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
        title={`Rename ${contextTargets[0]?.name ?? ""}`}
        actions={
          <>
            <Button
              onClick={() => {
                if (contextTargets.length !== 1) return;
                renameContextTarget(contextTargets[0], renameValue)
                  .then(() => {
                    setRenameOpen(false);
                    refresh();
                    showSnackbar("Nama item berhasil diubah", "edit");
                  })
                  .catch((error) =>
                    showSnackbar(`Gagal mengubah nama: ${error}`, "error"),
                  );
              }}
            >
              Rename
            </Button>
            <Button variant="text" onClick={() => setRenameOpen(false)}>
              Cancel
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
        open={propertiesOpen}
        onClose={() => setPropertiesOpen(false)}
        originRect={actionDialogOrigin}
        title={
          contextTargets.length > 1
            ? `Properties (${contextTargets.length} items)`
            : `${contextTargets[0]?.name ?? ""} Properties`
        }
        maxWidth={720}
        actions={<Button onClick={() => setPropertiesOpen(false)}>OK</Button>}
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
                          <td className="font-semibold pr-4 py-1">Name</td>
                          <td className="break-all">{item.properties.name}</td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">Path</td>
                          <td className="break-all">{item.properties.path}</td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">Type</td>
                          <td>
                            {item.properties.type}
                            {item.properties.extension
                              ? ` (.${item.properties.extension})`
                              : ""}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">Size</td>
                          <td>
                            {item.properties.is_dir
                              ? `${item.properties.item_count ?? 0} items`
                              : formatBytes(item.properties.size)}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">Created</td>
                          <td>{formatTimestamp(item.properties.created)}</td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            Last Modified
                          </td>
                          <td>{formatTimestamp(item.properties.modified)}</td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            Permissions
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
              aria-label="Close navigation menu"
              aria-hidden={!mobileSidebarOpen}
              tabIndex={mobileSidebarOpen ? 0 : -1}
              onClick={() => setMobileSidebarOpen(false)}
            />
            <Sidebar
              mobileOpen={mobileSidebarOpen}
              onCloseMobile={() => setMobileSidebarOpen(false)}
              openSettings={() => setShowExample(true)}
              state={state()}
              clipboard={clipboard}
              selectedItems={file}
              onCutSelected={() => cutItems(file.map(toMenuTarget))}
              onCopySelected={() => copyItems(file.map(toMenuTarget))}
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
                  size="lg"
                  aria-label="Open navigation menu"
                  onClick={() => setMobileSidebarOpen(true)}
                />
                <Button
                  icon="Search"
                  size="lg"
                  align="start"
                  variant="tonal"
                  className="app-search-button grow"
                  onClick={(e) => openDialogFrom(e, "Search Folder")}
                >
                  Search this folder
                </Button>
                <Button
                  className="app-terminal-button"
                  icon="terminal"
                  size="lg"
                  align="start"
                  onClick={() => currentPath && fsApi.openTerminal(currentPath)}
                >
                  terminal
                </Button>
              </header>
              <main
                className="section grow overflow-hidden app-file-panel"
                style={{ backgroundColor: "var(--md-sys-color-background)" }}
              >
                <Items
                  setFile={setFile}
                  onContextMenu={openContextMenu}
                  clipboardAvailable={Boolean(clipboard?.items.length)}
                  onCopy={copyItems}
                  onCut={cutItems}
                  onPaste={(destination) =>
                    pasteItems(destination ?? currentPath)
                  }
                  onDelete={deleteSelectedItems}
                  showSnackbar={showSnackbar}
                />
              </main>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <NavigationProvider>
      <AppContent />
    </NavigationProvider>
  );
}
