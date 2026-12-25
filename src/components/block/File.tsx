import React from "react";
import { Button, Card, Icon } from "../expressive";
import { FileItem } from "../../api/fs";

type FileProps = {
  file: FileItem;
  thumbnail?: string | null;
  isSelected: boolean;
  isBookmarked?: boolean;
  isDropTarget?: boolean;
  sortBy?: "name" | "size" | "modified" | null;
  trailingText: (value: string | number | null | undefined) => React.ReactNode;
  iconMap: Record<string, string>;
  iconColor?: string;
  handleFileClick: (
    event: React.MouseEvent<HTMLElement>,
    id: string,
    isContextMenu?: boolean,
  ) => void;
  handleFileDoubleClick: (file: FileItem) => void;
  onDragStartItem?: (event: React.DragEvent<HTMLElement>, file: FileItem) => void;
  onDragEndItem?: () => void;
  onDragOverFolder?: (event: React.DragEvent<HTMLElement>, file: FileItem) => void;
  onDragLeaveFolder?: (event: React.DragEvent<HTMLElement>, file: FileItem) => void;
  onDropOnFolder?: (event: React.DragEvent<HTMLElement>, file: FileItem) => void;
  display: "list" | "grid";
};

function FileComponent({
  file,
  thumbnail,
  isSelected,
  isBookmarked = false,
  isDropTarget = false,
  sortBy,
  trailingText,
  iconMap,
  iconColor,
  handleFileClick,
  handleFileDoubleClick,
  onDragStartItem,
  onDragEndItem,
  onDragOverFolder,
  onDragLeaveFolder,
  onDropOnFolder,
  display,
}: FileProps) {
  const sortValue =
    sortBy === "name"
      ? file.name
      : sortBy === "size"
        ? file.size
        : sortBy === "modified"
          ? file.modified
          : undefined;

  const dropHighlightClass = isDropTarget
    ? "ring-2 ring-[var(--md-sys-color-primary)] bg-[color-mix(in_srgb,var(--md-sys-color-primary)_14%,transparent)]"
    : "";

  const dragProps = {
    draggable: true,
    "data-drop-path": file.is_dir ? file.path : undefined,
    onDragStart: (e: React.DragEvent<HTMLElement>) => onDragStartItem?.(e, file),
    onDragEnd: () => onDragEndItem?.(),
    onDragOver: file.is_dir
      ? (e: React.DragEvent<HTMLElement>) => onDragOverFolder?.(e, file)
      : undefined,
    onDragLeave: file.is_dir
      ? (e: React.DragEvent<HTMLElement>) => onDragLeaveFolder?.(e, file)
      : undefined,
    onDrop: file.is_dir
      ? (e: React.DragEvent<HTMLElement>) => onDropOnFolder?.(e, file)
      : undefined,
  };

  return display === "list" ? (
    <Button
      align="start"
      size="xs"
      className={`w-full ${dropHighlightClass}`}
      shape="square"
      variant={isSelected ? "filled" : "tonal"}
      trailingProp={sortBy && trailingText(sortValue)}
      icon={iconMap[file.type] || "insert_drive_file"}
      iconColor={isSelected ? undefined : iconColor}
      onClick={(event) => handleFileClick(event, file.id)}
      onSelect={(e) => e.preventDefault()}
      onDoubleClick={() => handleFileDoubleClick(file)}
      onContextMenu={(e) => handleFileClick(e, file.id, true)}
      {...dragProps}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{file.name}</span>
        {isBookmarked && (
          <Icon
            name="bookmark"
            size={16}
            filled
            style={{
              color: "var(--md-sys-color-primary)",
              flex: "none",
            }}
          />
        )}
      </span>
    </Button>
  ) : (
    <Card
      onSelect={(e) => e.preventDefault()}
      onClick={(event) => handleFileClick(event, file.id)}
      onDoubleClick={() => handleFileDoubleClick(file)}
      onContextMenu={(e) => handleFileClick(e, file.id, true)}
      variant={isSelected ? "expressive" : "filled"}
      interactive
      className={`flex grow flex-col justify-start gap-2 p-4 min-w-1 w-full ${dropHighlightClass}`}
      {...dragProps}
    >
      <div className="w-full">
        <div
          style={{
            borderRadius: "var(--md-sys-shape-corner-medium)",
          }}
          className="flex items-center w-full justify-center aspect-square overflow-hidden"
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={file.name}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="w-full h-full object-cover rounded-md"
            />
          ) : (
            <Icon
              name={iconMap[file.type] || "insert_drive_file"}
              filled={isSelected}
              style={{ color: iconColor || "var(--md-sys-color-primary)" }}
              size={64}
            />
          )}
        </div>
        <div className="mt-4">
          <p className="text-sm text-center truncate" title={file.name}>
            {file.name}
          </p>
        </div>
      </div>
      {isBookmarked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-primary)] shadow-sm"
        >
          <Icon name="bookmark" size={18} filled />
        </span>
      )}
    </Card>
  );
}

const File = React.memo(FileComponent);
export default File;
