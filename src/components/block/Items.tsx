import React, { useEffect, useState } from "react";
import {
  AnchorRect,
  Button,
  ButtonGroup,
  Card,
  CardBody,
  ContextMenu,
  Dialog,
  DialogOriginRect,
  FloatingToolbar,
  Icon,
  Menu,
  MenuPlacement,
  ShapeContainer,
  Snackbar,
  TextField,
} from "../expressive";
import { FileItem, fileList } from "../../../data/file";
import Navigation from "./Navigation";
import File from "./File";
import HomeCard from "./HomeCard";
export default function Items({ setFile, setClipboard }: { setFile: React.Dispatch<React.SetStateAction<FileItem[]>>; setClipboard: React.Dispatch<React.SetStateAction<FileItem[]>> }) {

  const DISPLAY_OPTIONS: { value: "list" | "grid"; icon: string }[] = [
    { value: "list", icon: "view_list" },
    { value: "grid", icon: "view_module" },
  ];
  const [selectedFile, setSelectedFile] = useState<string[]>([]);
  const [anchoredMenu, setAnchoredMenu] = useState<{
    open: boolean;
    rect: AnchorRect | null;
    placement: MenuPlacement;
  }>({ open: false, rect: null, placement: "bottom-start" });
  const [contextMenu, setContextMenu] = useState<{
    open: boolean;
    x: number;
    y: number;
  }>({ open: false, x: 0, y: 0 });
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
  const [renameOpen, setRenameOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [dialogOrigin, setDialogOrigin] = useState<DialogOriginRect | null>(null);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    icon?: string;
    actionLabel?: string;
  }>({ open: false, message: "" });
  const [filterBy, setFilterBy] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"name" | "size" | "modified" | null>(
    null,
  );
  const showBottomToolbar = selectedFile.length > 0;
  const [selectMode, setSelectMode] = useState(true);
  const handleFileClick = (
    event: React.MouseEvent<HTMLElement>,
    fileId: string,
    left?: boolean,
  ) => {
    if (selectMode || event.ctrlKey) {
      if (event.ctrlKey) setSelectMode(true);
      setSelectedFile((prev) =>
        prev.includes(fileId)
          ? !left
            ? prev.filter((id) => id !== fileId)
            : prev
          : [...prev, fileId],
      );
    } else {
      setSelectedFile([fileId]);
    }
    if (left) {
      event.preventDefault();
      setContextMenu({ open: true, x: event.clientX, y: event.clientY });
    }
  };
  const invertSelection = () => {
    setSelectedFile((prev) => {
      const allFileIds = fileList.map((f) => f.id);
      const newSelected = allFileIds.filter((id) => !prev.includes(id));
      return newSelected;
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
  const filteredFileList = fileList.filter((file) => {
    if (!filterBy) return true;
    return file.type === filterBy;
  });
  const sortedFileList = [...filteredFileList].sort((a, b) => {
    if (sortBy === "name") {
      return a.name.localeCompare(b.name);
    } else if (sortBy === "size") {
      return a.size - b.size;
    } else if (sortBy === "modified") {
      return a.modified.getTime() - b.modified.getTime();
    }
    return 0;
  });

  const fileAction = (action: string) => {
    if (action === "copy") {
      const itemsToCopy = fileList.filter((f) => selectedFile.includes(f.id));
      setClipboard(itemsToCopy);
      setSnackbar({ open: true, message: "Item Copied", icon: "content_copy" });
      setSelectedFile([]);
    } else if (action === "move") {
      const itemsToMove = fileList.filter((f) => selectedFile.includes(f.id));
      setClipboard(itemsToMove);
      setSnackbar({ open: true, message: "Item Moved", icon: "content_cut" });
      setSelectedFile([]);
    }
  }
  const trailingText = (
    text: string | Date | null | undefined | number,
  ): React.ReactNode => {
    if (sortBy === "name" && typeof text === "string") {
      return text.charAt(0).toLocaleUpperCase();
    } else if (sortBy === "size" && typeof text === "number") {
      return text > 0
        ? text >= 1000000
          ? `${(text / 1000000).toFixed(1)} MB`
          : `${(text / 1000).toFixed(1)} KB`
        : "-";
    } else if (sortBy === "modified" && text instanceof Date) {
      return text.toLocaleDateString();
    }
  };
  useEffect(() => {
    if (selectedFile.length === 0) {
      setSelectMode(false);
    }
    setFile(fileList.filter((f) => selectedFile.includes(f.id)));
  }, [selectedFile]);
  const iconMap: Record<string, string> = {
    folder: "folder",
    document: "insert_drive_file",
    spreadsheet: "table",
    presentation: "co_present",
    image: "image",
    video: "video_file",
    archive: "insert_drive_file",
    text: "text_snippet",
  };
  const [display, setPalette] = useState<"list" | "grid">("list");
  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      <Menu
        open={anchoredMenu.open}
        anchorRect={anchoredMenu.rect}
        placement={anchoredMenu.placement}
        onClose={() => setAnchoredMenu((m) => ({ ...m, open: false }))}
        items={Object.keys(iconMap).map((ic, _) => ({
          id: ic,
          label: ic,
          icon: iconMap[ic],
          selected: ic === filterBy,
          onSelect: () =>
            filterBy === ic ? setFilterBy(null) : setFilterBy(ic),
        }))}
      />
      <Dialog
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        originRect={dialogOrigin}
        title={"Rename " + (selectedFile[0] ? fileList.find((f) => f.id === selectedFile[0])?.name : "")}
        actions={
          <>
            <Button onClick={() => setRenameOpen(false)}>
              Rename
            </Button>
            <Button variant="text" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
          </>
        }
      ><TextField label="" leadingIcon="edit" /></Dialog>
      <Dialog
        open={propertiesOpen}
        onClose={() => setPropertiesOpen(false)}
        originRect={dialogOrigin}
        title={(selectedFile[0] ? fileList.find((f) => f.id === selectedFile[0])?.name : "") + " Properties"}
        actions={
          <>
            <Button onClick={() => setPropertiesOpen(false)}>
              OK
            </Button>
          </>
        }
      >
        {fileList.find((f) => f.id === selectedFile[0])?.thumbnail && (
          <img
            src={fileList.find((f) => f.id === selectedFile[0])?.thumbnail}
            alt={fileList.find((f) => f.id === selectedFile[0])?.name}
            className="w-full h-48 object-cover rounded-md mb-4"
          />
        )}
        <table className="w-full">
          <tbody>
            <tr>
              <td className="font-semibold">Name</td>
              <td>{selectedFile[0] ? fileList.find((f) => f.id === selectedFile[0])?.name : ""}</td>
            </tr>
            <tr>
              <td className="font-semibold">Size</td>
              <td>{selectedFile[0] ? fileList.find((f) => f.id === selectedFile[0])?.size : ""}</td>
            </tr>
            <tr>
              <td className="font-semibold">Last Modified</td>
              <td>{selectedFile[0] ? String(fileList.find((f) => f.id === selectedFile[0])?.modified ?? "") : ""}</td>
            </tr>
            <tr>
              <td className="font-semibold">Type</td>
              <td>{selectedFile[0] ? fileList.find((f) => f.id === selectedFile[0])?.type : ""}</td>
            </tr>
          </tbody>
        </table>
      </Dialog>
      <ContextMenu
        open={contextMenu.open}
        x={contextMenu.x}
        y={contextMenu.y}
        onClose={() => setContextMenu((m) => ({ ...m, open: false }))}
        items={[
          {
            id: "open",
            label: "Buka Item",
            icon: "open_in_new",
            shortcut: "Enter",
          },
          {
            id: "rename",
            label: "Ubah Nama",
            icon: "edit",
            shortcut: "F2",
            onSelect: () => {
              setDialogOrigin({
                left: contextMenu.x,
                top: contextMenu.y,
                width: 0,
                height: 0,
              });
              setRenameOpen(true);
            }
          },
          {
            id: "properties",
            label: "Properti",
            icon: "info",
            shortcut: "Ctrl + I",
            onSelect: () => {
              setDialogOrigin({
                left: contextMenu.x,
                top: contextMenu.y,
                width: 0,
                height: 0,
              });
              setPropertiesOpen(true);
            }
          },
          { id: "div-1", divider: true },
          {
            id: "delete",
            label: "Hapus Permanen",
            icon: "delete",
            shortcut: "Del",
            danger: true,
            onSelect: () =>
              setSnackbar({ open: true, message: "Item dipindahkan ke sampah", icon: "delete" }),
          },
        ]}
      />
      <Snackbar
        open={snackbar.open}
        message={snackbar.message}
        icon={snackbar.icon}
        actionLabel={snackbar.actionLabel}
        onAction={() =>
          setSnackbar({
            open: true,
            message: "Tindakan dibatalkan!",
            icon: "undo",
          })
        }
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
      />
      <FloatingToolbar
        visible={showBottomToolbar}
        floating
        variant="vibrant"
        items={[
          {
            id: "open",
            icon: "open_in_new",
            ariaLabel: "Open",
            onClick: () => {
              setSelectedFile([]);
            },
          },
          {
            id: "copy",
            icon: "content_copy",
            ariaLabel: "Copy",
            onClick: () => fileAction("copy"),
          },
          {
            id: "move",
            icon: "content_cut",
            ariaLabel: "Move",
            onClick: () => fileAction("move"),
          },
        ]}
      />
      <Navigation paths={["C:", "path", "to", "folder"]} />
      <div className="flex items-center justify-between">
        <h3 className="md-title-large">Folder Name</h3>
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
            onClick={() => setSelectMode(false)}
          />
          <span>{selectedFile.length} file selected</span>
          <span className="grow" />
          <Button
            variant="outlined"
            onClick={() =>
              selectedFile.length < fileList.length
                ? setSelectedFile(fileList.map((f) => f.id))
                : setSelectedFile([])
            }
          >
            {selectedFile.length === fileList.length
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
      <div className="flex flex-col gap-4 h-full overflow-y-auto min-h-0">
        <HomeCard />
        <div
          className={`gap-2 ${display === "list" ? " grid" : "flex flex-wrap"} h-auto min-h-0`}
        >
          {sortedFileList.map((file) =>
            <File
              file={file}
              selectedFile={selectedFile}
              sortBy={sortBy}
              trailingText={trailingText}
              iconMap={iconMap}
              handleFileClick={handleFileClick}
              display={display}
            />
          )}
        </div>
      </div>
    </div>
  );
}
