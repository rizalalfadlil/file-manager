import React, { useEffect, useState } from "react";
import {
  AnchorRect,
  Button,
  ButtonGroup,
  Card,
  Chip,
  Icon,
  Menu,
  MenuPlacement,
} from "../expressive";
import { label } from "motion/react-client";
import { fileList } from "../../../data/file";
export default function Items() {
  const paths = ["C:", "path", "to", "folder"];
  const DISPLAY_OPTIONS: { value: "list" | "grid"; icon: string }[] = [
    { value: "list", icon: "view_list" },
    { value: "grid", icon: "view_module" },
  ];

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
  const [selectedFile, setSelectedFile] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(true);
  const handleFileClick = (
    event: React.MouseEvent<HTMLElement>,
    fileId: string,
  ) => {
    if (selectMode || event.ctrlKey) {
      if (event.ctrlKey) setSelectMode(true);
      setSelectedFile((prev) =>
        prev.includes(fileId)
          ? prev.filter((id) => id !== fileId)
          : [...prev, fileId],
      );
    } else {
      setSelectedFile([fileId]);
    }
    // if (event.ctrlKey) setSelectMode(true);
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
        items={Object.keys(iconMap).map((ic, index) => ({
          id: ic,
          label: ic,
          icon: iconMap[ic],
          selected: ic === filterBy,
          onSelect: () =>
            filterBy === ic ? setFilterBy(null) : setFilterBy(ic),
        }))}
      />
      <nav className="flex gap-2 items-center">
        {paths.map((p, i) => (
          <span className="flex items-center gap-2">
            <Chip icon="folder" label={p} /> <Icon name="chevron_right" />
          </span>
        ))}
      </nav>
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
      <div
        className={`overflow-y-auto gap-2 ${display === "list" ? " grid" : "flex flex-wrap"} h-auto min-h-0`}
      >
        {sortedFileList.map((file) =>
          display === "list" ? (
            <Button
              align="start"
              size="lg"
              shape="square"
              variant={selectedFile.includes(file.id) ? "tonal" : "text"}
              trailingProp={sortBy && trailingText(file[sortBy])}
              icon={iconMap[file.type] || "insert_drive_file"}
              onClick={(event) => handleFileClick(event, file.id)}
            >
              {file.name}
            </Button>
          ) : (
            <Card
              onClick={(event) => handleFileClick(event, file.id)}
              variant={
                selectedFile.includes(file.id) ? "expressive" : "outlined"
              }
              interactive
              children={
                <div className="w-full">
                  <div
                    style={{
                      borderRadius: "var(--md-sys-shape-corner-medium)",
                      backgroundColor:
                        "var(--md-sys-color-surface-container-high)",
                    }}
                    className="flex items-center w-full justify-center aspect-square"
                  >
                    {file.thumbnail ? (
                      <img
                        src={file.thumbnail}
                        alt={file.name}
                        className="w-full h-full object-cover rounded-md"
                      />
                    ) : (
                      <Icon
                        name={iconMap[file.type] || "insert_drive_file"}
                        size={64}
                      />
                    )}
                  </div>
                  <div className="mt-8">
                    <p className="text-sm text-center ">{file.name}</p>
                  </div>
                </div>
              }
              className="flex flex-col justify-start gap-2 p-4 w-48 h-64"
            />
          ),
        )}
      </div>
    </div>
  );
}
