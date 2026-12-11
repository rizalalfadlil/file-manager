import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AnchorRect,
  Button,
  ButtonGroup,
  FloatingToolbar,
  LinearProgress,
  Menu,
  MenuPlacement,
  ScrollArea,
  SplitButton,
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
import { usePreferences } from "../../api/preferences";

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
  const { language, t } = usePreferences();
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
  const thumbRequestedRef = useRef<Set<string>>(new Set());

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
      showSnackbar(t("Failed to open file: {error}", { error: err }), "error");
    });
  };

  const handleFileClick = (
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
      setSelectMode(true)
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
    if (descending) {
      if (sortBy === "name") {
        return b.name.localeCompare(a.name);
      } else if (sortBy === "size") {
        return b.size - a.size;
      } else if (sortBy === "modified") {
        return (b.modified ?? 0) - (a.modified ?? 0);
      }
    } else {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      } else if (sortBy === "size") {
        return a.size - b.size;
      } else if (sortBy === "modified") {
        return (a.modified ?? 0) - (b.modified ?? 0);
      }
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
      return new Date(value).toLocaleDateString(language === "id" ? "id-ID" : "en-US");
    }
    return null;
  };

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

  const selectedItem = selectedFile[0]
    ? items.find((f) => f.id === selectedFile[0])
    : undefined;

  const isHomeFolder =
    Boolean(standardFolders?.home) && currentPath === standardFolders?.home;

  return (
    <div
      className="items-view flex flex-col gap-4 h-full min-h-0"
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
          onClick: () => setSelectedFile([]),
        }}
      />
      <NavigationBreadcrumb />
      <div className="items-toolbar-row grid sm:flex items-center justify-between">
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
            onChange={(val) => setPalette(val as "list" | "grid")}
          />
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
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <HomeCard />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence initial={false} mode="wait">
          {!loading && !errorMsg && sortedFileList.length === 0 ? (
            <motion.div
              key="empty-directory"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex items-center justify-center py-12 opacity-60 text-sm"
            >
              {t("Folder is empty")}
            </motion.div>
          ) : (
            <motion.div
              key="directory-items"
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={`gap-2 grid h-auto min-h-0 p-4 ${display === "grid" ? "md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6" : ""}`}
            >
              <AnimatePresence initial={false}>
                {sortedFileList.map((file) => (
                  <motion.div
                    key={file.path}
                    layout
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="items-file-entry"
                  >
                    <File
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
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </ScrollArea>
    </div>
  );
}
