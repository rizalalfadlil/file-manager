import React, { useEffect, useState } from "react";
import {
  Button,
  ContextMenu,
  Dialog,
  DialogOriginRect,
  LinearProgress,
  Snackbar,
  TextField,
} from "./components/expressive";
import Showcase from "./Showcase";
import "./App.css";
import Sidebar from "./components/block/Sidebar";
import Items from "./components/block/Items";
import Search from "./components/block/Search";
import { FileItem, formatBytes, fsApi, ItemProperties } from "./api/fs";
import { NavigationProvider, useNavigation } from "./api/navigation";
import {
  ContextMenuTarget,
  createContextMenuItems,
} from "./api/menu";

function AppContent() {
  const { currentPath, navigateTo, openItem } = useNavigation();
  const [showExample, setShowExample] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogOrigin, setDialogOrigin] = useState<DialogOriginRect | null>(
    null,
  );
  const [dialogTitle, setDialogTitle] = useState("Search Folder");
  const [file, setFile] = useState<FileItem[]>([]);
  const [clipboard, setClipboard] = useState<FileItem[]>([]);
  const [contextTarget, setContextTarget] = useState<ContextMenuTarget | null>(
    null,
  );
  const [contextMenu, setContextMenu] = useState({
    open: false,
    x: 0,
    y: 0,
  });
  const [actionDialogOrigin, setActionDialogOrigin] =
    useState<DialogOriginRect | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [propertiesData, setPropertiesData] = useState<ItemProperties | null>(
    null,
  );
  const [propertiesThumb, setPropertiesThumb] = useState<string | null>(null);
  const [propertiesLoading, setPropertiesLoading] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    icon?: string;
  }>({ open: false, message: "" });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FileItem[]>([]);
  const [searching, setSearching] = useState(false);

  const showSnackbar = (message: string, icon?: string) => {
    setSnackbar({ open: true, message, icon });
  };

  const formatTimestamp = (timestamp: number | null | undefined) =>
    timestamp ? new Date(timestamp).toLocaleString() : "-";

  const openContextMenu = (
    target: ContextMenuTarget,
    x: number,
    y: number,
  ) => {
    setContextTarget(target);
    setContextMenu({ open: true, x, y });
  };

  const setActionDialogOriginFromContext = () => {
    setActionDialogOrigin({
      left: contextMenu.x,
      top: contextMenu.y,
      width: 0,
      height: 0,
    });
  };

  const contextMenuItems = createContextMenuItems({
    onOpen: () => {
      if (!contextTarget) return;
      const result = contextTarget.isDirectory
        ? (navigateTo(contextTarget.path), Promise.resolve())
        : fsApi.openItem(contextTarget.path);
      result.catch((err) => showSnackbar(`Gagal membuka item: ${err}`, "error"));
    },
    onRename: () => {
      setActionDialogOriginFromContext();
      setRenameOpen(true);
    },
    onProperties: () => {
      setActionDialogOriginFromContext();
      setPropertiesOpen(true);
    },
    onDelete: () =>
      showSnackbar("Item dipindahkan ke sampah", "delete"),
  });

  useEffect(() => {
    if (!propertiesOpen || !contextTarget) return;
    let cancelled = false;
    setPropertiesLoading(true);
    setPropertiesData(null);
    setPropertiesThumb(null);

    Promise.all([
      fsApi.getItemProperties(contextTarget.path),
      fsApi.getThumbnail(contextTarget.path, 512),
    ])
      .then(([properties, thumbnail]) => {
        if (cancelled) return;
        setPropertiesData(properties);
        setPropertiesThumb(thumbnail);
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
  }, [propertiesOpen, contextTarget]);

  const openSelected = () => {
    if (file.length !== 1) return;
    openItem(file[0]);
  };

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
    if (clipboard.length > 0) {
      if (file.length > 0 && file[0].type === "folder") {
        return "Clipboard_Folder";
      } else return "Clipboard";
    }
    if (file.length > 0) {
      if (file.length === 1) {
        return file[0].type === "folder" ? "Single_Folder" : "Single_File";
      } else if (file.length > 1) {
        if (file.every((f) => f.type === "folder")) return "Multiple_Folder";
        if (file.every((f) => f.type !== "folder")) return "Multiple_File";
        return "Mixed";
      }
    }
    return "idle";
  };

  return (
    <div>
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
      <Dialog
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        originRect={actionDialogOrigin}
        title={`Rename ${contextTarget?.name ?? ""}`}
        actions={
          <>
            <Button onClick={() => setRenameOpen(false)}>Rename</Button>
            <Button variant="text" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
          </>
        }
      >
        <TextField label="" leadingIcon="edit" />
      </Dialog>
      <Dialog
        open={propertiesOpen}
        onClose={() => setPropertiesOpen(false)}
        originRect={actionDialogOrigin}
        title={`${propertiesData?.name ?? contextTarget?.name ?? ""} Properties`}
        actions={<Button onClick={() => setPropertiesOpen(false)}>OK</Button>}
      >
        {propertiesLoading ? (
          <LinearProgress />
        ) : (
          <>
            {propertiesThumb && (
              <img
                src={propertiesThumb}
                alt={propertiesData?.name ?? contextTarget?.name ?? ""}
                className="w-full h-48 object-contain rounded-md mb-4"
              />
            )}
            <table className="w-full text-sm">
              <tbody>
                <tr>
                  <td className="font-semibold pr-4 py-1">Name</td>
                  <td className="break-all">
                    {propertiesData?.name ?? contextTarget?.name ?? ""}
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold pr-4 py-1">Path</td>
                  <td className="break-all">
                    {propertiesData?.path ?? contextTarget?.path ?? ""}
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold pr-4 py-1">Type</td>
                  <td>
                    {propertiesData?.type ?? contextTarget?.type ?? ""}
                    {propertiesData?.extension
                      ? ` (.${propertiesData.extension})`
                      : ""}
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold pr-4 py-1">Size</td>
                  <td>
                    {propertiesData?.is_dir
                      ? `${propertiesData.item_count ?? 0} items`
                      : formatBytes(propertiesData?.size ?? contextTarget?.size ?? 0)}
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold pr-4 py-1">Created</td>
                  <td>{formatTimestamp(propertiesData?.created)}</td>
                </tr>
                <tr>
                  <td className="font-semibold pr-4 py-1">Last Modified</td>
                  <td>
                    {formatTimestamp(
                      propertiesData?.modified ?? contextTarget?.modified,
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold pr-4 py-1">Permissions</td>
                  <td>{propertiesData?.permissions ?? "-"}</td>
                </tr>
              </tbody>
            </table>
          </>
        )}
      </Dialog>
      <Snackbar
        open={snackbar.open}
        message={snackbar.message}
        icon={snackbar.icon}
        onAction={() =>
          showSnackbar("Tindakan dibatalkan!", "undo")
        }
        onClose={() => setSnackbar((current) => ({ ...current, open: false }))}
      />
      {showExample ? (
        <Showcase close={() => setShowExample(false)} />
      ) : (
        <div className="background h-dvh select-none flex flex-col">
          <div className="flex gap-4 h-full grow items-stretch">
            <Sidebar
              openSettings={() => setShowExample(true)}
              state={state()}
              setClipboard={setClipboard}
              onOpenSelected={openSelected}
              onContextMenu={openContextMenu}
            />
            <div className="section grow">
              <header className="flex items-center justify-start gap-4">
                <Button
                  icon="Search"
                  size="lg"
                  align="start"
                  variant="tonal"
                  className="grow"
                  onClick={(e) => openDialogFrom(e, "Search Folder")}
                >
                  search this folder
                </Button>
                <Button
                  icon="terminal"
                  size="lg"
                  align="start"
                  onClick={() => currentPath && fsApi.openTerminal(currentPath)}
                >
                  terminal
                </Button>
              </header>
              <main
                className="section grow overflow-hidden"
                style={{ backgroundColor: "var(--md-sys-color-background)" }}
              >
                <Items
                  setFile={setFile}
                  setClipboard={setClipboard}
                  onContextMenu={openContextMenu}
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
