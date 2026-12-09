import React, { useEffect, useRef, useState } from "react";
import {
  AnchorRect,
  Button,
  ButtonGroup,
  FloatingToolbar,
  LinearProgress,
  Menu,
  MenuPlacement,
  ScrollArea,
} from "../expressive";
import {
  FileItem,
  formatBytes,
  fsApi,
} from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import NavigationBreadcrumb from "./NavigationBreadcrumb";
import File from "./File";
import HomeCard from "./HomeCard";
import { ContextMenuTarget } from "../../api/menu";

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
  onPaste: (destination?: string) => void;
  onDelete: (targets: ContextMenuTarget[]) => void;
  showSnackbar: (message: string, icon?: string) => void;
};

export default function Items({
  setFile,
  onContextMenu,
  clipboardAvailable,
  onCopy,
  onCut,
  onPaste,
  onDelete,
  showSnackbar,
}: ItemsProps) {
  const {
    currentPath,
    refreshKey,
    standardFolders,
    setBreadcrumbs: onBreadcrumbsChange,
    openItem,
  } = useNavigation();
  const DISPLAY_OPTIONS: { value: "list" | "grid"; icon: string }[] = [
    { value: "list", icon: "view_list" },
    { value: "grid", icon: "view_module" },
  ];

  const [items, setItems] = useState<FileItem[]>([]);
  const [folderName, setFolderName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<string, string | null>>(
    {},
  );
  const thumbRequestedRef = useRef<Set<string>>(new Set());

  const [selectedFile, setSelectedFile] = useState<string[]>([]);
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

  useEffect(() => {
    if (!currentPath) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setSelectedFile([]);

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

  // Lazy-load thumbnails for image items in grid view
  useEffect(() => {
    if (display !== "grid") return;
    let cancelled = false;
    const imageItems = items.filter(
      (item) =>
        item.type === "image" && !thumbRequestedRef.current.has(item.path),
    );
    if (imageItems.length === 0) return;

    const loadBatch = async () => {
      for (const item of imageItems) {
        if (cancelled) break;
        thumbRequestedRef.current.add(item.path);
        try {
          const thumb = await fsApi.getThumbnail(item.path, 256);
          if (!cancelled) {
            setThumbnails((prev) => ({ ...prev, [item.path]: thumb }));
          }
        } catch {
          if (!cancelled) {
            setThumbnails((prev) => ({ ...prev, [item.path]: null }));
          }
        }
      }
    };

    loadBatch();
    return () => {
      cancelled = true;
    };
  }, [display, items]);

  const openTargetItem = (item: FileItem) => {
    openItem(item).catch((err) => {
      showSnackbar(`Gagal membuka file: ${err}`, "error");
    });
  };

  const handleFileClick = (
    event: React.MouseEvent<HTMLElement>,
    fileId: string,
    isContextMenu?: boolean,
  ) => {
    event.stopPropagation();
    if (selectMode || event.ctrlKey) {
      if (event.ctrlKey) setSelectMode(true);
      setSelectedFile((prev) =>
        prev.includes(fileId)
          ? !isContextMenu
            ? prev.filter((id) => id !== fileId)
            : prev
          : [...prev, fileId],
      );
    } else {
      setSelectedFile([fileId]);
    }
    if (isContextMenu) {
      event.preventDefault();
      const item = items.find((file) => file.id === fileId);
      if (item) {
        const selectedItems = selectedFile.includes(fileId)
          ? items.filter((file) => selectedFile.includes(file.id))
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
  };

  const toContextTarget = (item: FileItem): ContextMenuTarget => ({
    name: item.name,
    path: item.path,
    kind: item.is_dir ? "folder" : "file",
    type: item.type,
    size: item.size,
    modified: item.modified,
  });

  const invertSelection = () => {
    setSelectedFile((prev) => {
      const allFileIds = items.map((f) => f.id);
      return allFileIds.filter((id) => !prev.includes(id));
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

  const filteredFileList = items.filter((file) => {
    if (!filterBy) return true;
    return file.type === filterBy;
  });

  const sortedFileList = [...filteredFileList].sort((a, b) => {
    if (sortBy === "name") {
      return a.name.localeCompare(b.name);
    } else if (sortBy === "size") {
      return a.size - b.size;
    } else if (sortBy === "modified") {
      return (a.modified ?? 0) - (b.modified ?? 0);
    }
    return 0;
  });

  const trailingText = (
    value: string | number | null | undefined,
  ): React.ReactNode => {
    if (sortBy === "name" && typeof value === "string") {
      return value.charAt(0).toLocaleUpperCase();
    } else if (sortBy === "size" && typeof value === "number") {
      return value > 0 ? formatBytes(value) : "-";
    } else if (sortBy === "modified" && typeof value === "number") {
      return new Date(value).toLocaleDateString();
    }
    return null;
  };

  useEffect(() => {
    if (selectedFile.length === 0) {
      setSelectMode(false);
    }
    setFile(items.filter((f) => selectedFile.includes(f.id)));
  }, [selectedFile, items]);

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

  const selectedItem = selectedFile[0]
    ? items.find((f) => f.id === selectedFile[0])
    : undefined;

  const isHomeFolder =
    Boolean(standardFolders?.home) && currentPath === standardFolders?.home;

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      <Menu
        open={anchoredMenu.open}
        anchorRect={anchoredMenu.rect}
        placement={anchoredMenu.placement}
        onClose={() => setAnchoredMenu((m) => ({ ...m, open: false }))}
        items={Object.keys(iconMap).map((ic) => ({
          id: ic,
          label: ic,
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
            ariaLabel: "Open",
            disabled: selectedFile.length !== 1,
            onClick: () => {
              if (selectedItem) {
                openTargetItem(selectedItem);
              }
            },
          },
          {
            id: "copy",
            icon: "content_copy",
            ariaLabel: "Copy",
            disabled: selectedFile.length === 0,
            onClick: () =>
              onCopy(items.filter((item) => selectedFile.includes(item.id)).map(toContextTarget)),
          },
          {
            id: "cut",
            icon: "content_cut",
            ariaLabel: "Cut",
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
                      ? "Paste Into Folder"
                      : "Paste Here",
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
            ariaLabel: "Delete",
            disabled: selectedFile.length === 0,
            onClick: () =>
              onDelete(items.filter((item) => selectedFile.includes(item.id)).map(toContextTarget)),
          },
        ]}
      />
      <NavigationBreadcrumb />
      <div className="flex items-center justify-between">
        <h3 className="md-title-large">{folderName || "Home"}</h3>
        <div className="flex gap-2 items-center">
          <Button
            icon="sort"
            variant={sortBy ? "filled" : "tonal"}
            onClick={cycleSortOptions}
          >
            {sortBy ? sortBy : "Sort"}
          </Button>
          <Button
            icon="filter_alt"
            variant={filterBy ? "filled" : "tonal"}
            onClick={(e) => openAnchoredMenu(e, "bottom-end")}
          >
            {filterBy ? filterBy : "filter"}
          </Button>
          <ButtonGroup
            options={DISPLAY_OPTIONS}
            value={display}
            onChange={(val) => setPalette(val as "list" | "grid")}
          />
        </div>
      </div>
      {selectMode && (
        <div
          className="px-8 py-4 flex items-center gap-4"
          style={{
            color: "var(--md-sys-color-on-surface-variant)",
            backgroundColor: "var(--md-sys-color-surface-variant)",
            borderRadius: "var(--md-sys-shape-corner-large)",
          }}
        >
          <Button
            icon="close"
            variant="text"
            shape="icon"
            onClick={() => {
              setSelectMode(false);
              setSelectedFile([]);
            }}
          />
          <span>{selectedFile.length} file selected</span>
          <span className="grow" />
          <Button
            variant="outlined"
            onClick={() =>
              selectedFile.length < items.length
                ? setSelectedFile(items.map((f) => f.id))
                : setSelectedFile([])
            }
          >
            {selectedFile.length === items.length
              ? "Deselect All"
              : "Select All"}
          </Button>
          <Button variant="outlined" onClick={invertSelection}>
            Invert Selection
          </Button>
        </div>
      )}
      <hr
        style={{ borderColor: "var(--md-sys-color-surface-container-high)" }}
      />
      <ScrollArea
        className="flex flex-col gap-4 h-full overflow-y-auto min-h-0"
        onClick={() => setSelectedFile([])}
        onContextMenu={(event) => {
          event.preventDefault();
          onContextMenu([], currentPath, event.clientX, event.clientY);
        }}
      >
        {loading && <LinearProgress />}
        {errorMsg && (
          <div className="p-4 text-sm opacity-80">{errorMsg}</div>
        )}
        {isHomeFolder && <HomeCard />}
        {!loading && !errorMsg && sortedFileList.length === 0 ? (
          <div className="flex items-center justify-center py-12 opacity-60 text-sm">
            Folder is empty
          </div>
        ) : (
          <div
            className={`gap-2 ${display === "list" ? "grid" : "flex flex-wrap"} h-auto min-h-0`}
          >
            {sortedFileList.map((file) => (
              <File
                key={file.id}
                file={file}
                thumbnail={thumbnails[file.path]}
                selectedFile={selectedFile}
                sortBy={sortBy}
                trailingText={trailingText}
                iconMap={iconMap}
                handleFileClick={handleFileClick}
                handleFileDoubleClick={openTargetItem}
                display={display}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
