import React from "react";
import { Button, Card, Icon } from "../expressive";
import { FileItem } from "../../api/fs";

type FileProps = {
  file: FileItem;
  thumbnail?: string | null;
  selectedFile: string[];
  sortBy?: "name" | "size" | "modified" | null;
  trailingText: (value: string | number | null | undefined) => React.ReactNode;
  iconMap: Record<string, string>;
  handleFileClick: (
    event: React.MouseEvent<HTMLElement>,
    id: string,
    isContextMenu?: boolean,
  ) => void;
  handleFileDoubleClick: (file: FileItem) => void;
  display: "list" | "grid";
};

export default function File({
  file,
  thumbnail,
  selectedFile,
  sortBy,
  trailingText,
  iconMap,
  handleFileClick,
  handleFileDoubleClick,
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
  
  

  return display === "list" ? (
    <Button
      align="start"
      size="lg"
      shape="square"
      variant={selectedFile.includes(file.id) ? "tonal" : "text"}
      trailingProp={sortBy && trailingText(sortValue)}
      icon={iconMap[file.type] || "insert_drive_file"}
      onClick={(event) => handleFileClick(event, file.id)}
      onDoubleClick={() => handleFileDoubleClick(file)}
      onContextMenu={(e) => handleFileClick(e, file.id, true)}
    >
      {file.name}
    </Button>
  ) : (
    <Card
      onClick={(event) => handleFileClick(event, file.id)}
      onDoubleClick={() => handleFileDoubleClick(file)}
      onContextMenu={(e) => handleFileClick(e, file.id, true)}
      variant={selectedFile.includes(file.id) ? "expressive" : "outlined"}
      interactive
      className="flex flex-col justify-start gap-2 p-4 w-48 h-64"
    >
      <div className="w-full">
        <div
          style={{
            borderRadius: "var(--md-sys-shape-corner-medium)",
            backgroundColor: "var(--md-sys-color-surface-container-high)",
          }}
          className="flex items-center w-full justify-center aspect-square overflow-hidden"
        >
          {thumbnail ? (
            <img
              src={thumbnail}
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
        <div className="mt-4">
          <p className="text-sm text-center truncate" title={file.name}>
            {file.name}
          </p>
        </div>
      </div>
    </Card>
  );
}
