import React from "react";
import { ExpressiveShape, ExpressiveShapeName, Icon } from "../expressive";
import { FileItem } from "../../api/fs";

const iconShapeMap: Record<string, ExpressiveShapeName> = {
  folder: "squircle",
  document: "cookie-4",
  spreadsheet: "square",
  presentation: "burst",
  image: "cookie-9",
  video: "pentagon",
  audio: "clover-4",
  archive: "gem",
  text: "arch",
  code: "diamond",
  executable: "triangle",
  other: "ghost",
};

type FileProps = {
  file: FileItem;
  index?: number;
  totalCount?: number;
  columns?: number;
  thumbnail?: string | null;
  appIcon?: string | null;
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

export function getItemBorderRadius(
  display: "list" | "grid",
  index: number,
  totalCount: number,
  columns: number,
): string {
  const high = "22px";
  if (totalCount <= 1) return high;

  if (display === "list") {
    const low = "6px";
    const top = index === 0 ? high : low;
    const bottom = index === totalCount - 1 ? high : low;
    return `${top} ${top} ${bottom} ${bottom}`;
  }

  const low = "8px";
  const cols = Math.max(1, columns);
  const row = Math.floor(index / cols);
  const col = index % cols;
  const lastRow = Math.floor((totalCount - 1) / cols);

  const tl = row === 0 && col === 0 ? high : low;
  const tr = row === 0 && (col === cols - 1 || index === totalCount - 1) ? high : low;
  const bl = row === lastRow && col === 0 ? high : low;
  const br = index === totalCount - 1 ? high : low;

  return `${tl} ${tr} ${br} ${bl}`;
}

function FileComponent({
  file,
  index = 0,
  totalCount = 1,
  columns = 1,
  thumbnail,
  appIcon,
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

  const borderRadius = getItemBorderRadius(display, index, totalCount, columns);
  const iconColorValue = iconColor || "var(--md-sys-color-primary)";
  const iconShapeFill = `color-mix(in srgb, ${iconColorValue} 80%, var(--md-sys-color-${isSelected ? "secondary-container" : "surface-container"}))`;
  const iconForeground = isSelected
    ? "var(--md-sys-color-secondary-container)"
    : "var(--md-sys-color-surface)";
  const iconShape = iconShapeMap[file.type] ?? "circle";
  const iconName = iconMap[file.type] || "insert_drive_file";
  const dragImage = (
    <span
      data-file-drag-image
      aria-hidden="true"
      className="fixed -left-[10000px] -top-[10000px] inline-flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl"
      style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
    >
      <ExpressiveShape
        shape={iconShape}
        size={48}
        fill={iconShapeFill}
        style={{ position: "absolute" }}
      />
      {appIcon ? (
        <img
          src={appIcon}
          alt=""
          draggable={false}
          className="relative h-7 w-7 object-contain"
        />
      ) : (
        <Icon
          name={iconName}
          size={30}
          filled={!isSelected}
          style={{ color: iconForeground, position: "relative" }}
        />
      )}
    </span>
  );

  const dropHighlightClass = isDropTarget
    ? "ring-2 ring-[var(--md-sys-color-primary)] !bg-[color-mix(in_srgb,var(--md-sys-color-primary)_14%,transparent)]"
    : "";

  const commonProps = {
    role: "option" as const,
    "aria-selected": isSelected,
    tabIndex: 0,
    draggable: true,
    "data-drop-path": file.is_dir ? file.path : undefined,
    style: { borderRadius },
    onClick: (event: React.MouseEvent<HTMLElement>) =>
      handleFileClick(event, file.id),
    onDoubleClick: () => handleFileDoubleClick(file),
    onContextMenu: (e: React.MouseEvent<HTMLElement>) =>
      handleFileClick(e, file.id, true),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleFileDoubleClick(file);
      }
    },
    onDragStart: (e: React.DragEvent<HTMLElement>) => {
      const image = e.currentTarget.querySelector<HTMLElement>(
        "[data-file-drag-image]",
      );
      if (image) {
        const bounds = image.getBoundingClientRect();
        e.dataTransfer.setDragImage(image, bounds.width / 2, bounds.height / 2);
      }
      onDragStartItem?.(e, file);
    },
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

  if (display === "list") {
    return (
      <div
        className={`md-file-item ${isSelected ? "is-selected" : ""} flex w-full min-h-11 items-center gap-3 px-4 py-2 ${dropHighlightClass}`}
        {...commonProps}
      >
        <span
          className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <ExpressiveShape
            shape={iconShape}
            size={32}
            fill={iconShapeFill}
            style={{ position: "absolute", inset: 0 }}
          />
          {appIcon ? (
            <img
              src={appIcon}
              alt=""
              draggable={false}
              className="relative h-[18px] w-[18px] object-contain"
            />
          ) : (
            <Icon
              name={iconName}
              size={20}
              filled={isSelected || file.is_dir}
              style={{ color: iconForeground, position: "relative" }}
            />
          )}
        </span>

        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="truncate text-sm font-medium" title={file.name}>
            {file.name}
          </span>
          {isBookmarked && (
            <Icon
              name="bookmark"
              size={15}
              filled
              style={{
                color: "var(--md-sys-color-primary)",
                flex: "none",
              }}
            />
          )}
        </span>

        {sortBy && (
          <span
            className="shrink-0 text-xs tabular-nums"
            style={{
              color: isSelected
                ? "var(--md-sys-color-on-secondary-container)"
                : "var(--md-sys-color-on-surface-variant)",
              opacity: 0.85,
            }}
          >
            {trailingText(sortValue)}
          </span>
        )}
        {dragImage}
      </div>
    );
  }

  return (
    <div
      className={`md-file-item ${isSelected ? "is-selected" : ""} flex w-full min-w-1 grow flex-col justify-start gap-2.5 p-3 ${dropHighlightClass}`}
      {...commonProps}
    >
      <div
        className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl"
        style={
          thumbnail
            ? {
                backgroundColor: isSelected
                  ? "color-mix(in srgb, var(--md-sys-color-on-secondary-container) 8%, transparent)"
                  : "var(--md-sys-color-surface-container)",
              }
            : undefined
        }
      >
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={file.name}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="relative flex h-full w-full items-center justify-center" aria-hidden="true">
            <ExpressiveShape
              shape={iconShape}
              size={88}
              fill={iconShapeFill}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: "min(76%, 104px)",
                height: "auto",
                transform: "translate(-50%, -50%)",
              }}
            />
            {appIcon ? (
              <img
                src={appIcon}
                alt=""
                draggable={false}
                className="relative h-11 w-11 object-contain drop-shadow-sm"
              />
            ) : (
              <Icon
                name={iconName}
                filled={!isSelected}
                style={{ color: iconForeground, position: "relative" }}
                size={48}
              />
            )}
          </span>
        )}
      </div>

      <p
        className="truncate px-1 text-center text-[13px] font-medium"
        title={file.name}
      >
        {file.name}
      </p>
      {dragImage}

      {isBookmarked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-2.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-primary)] shadow-sm"
        >
          <Icon name="bookmark" size={16} filled />
        </span>
      )}
    </div>
  );
}

const File = React.memo(FileComponent);
export default File;
