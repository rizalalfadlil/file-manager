import React from 'react'
import { Button, Card, Icon } from '../expressive'
import { FileItem } from '../../../data/file'

export default function File({ file, selectedFile, sortBy, trailingText, iconMap, handleFileClick, display }: { file: FileItem, selectedFile: string[], sortBy?: "name" | "size" | "modified" | null, trailingText: (value: string | Date | null | undefined | number) => React.ReactNode , iconMap: Record<string, string>, handleFileClick: (event: React.MouseEvent<HTMLElement>, id: string, isContextMenu?: boolean) => void, display: "list" | "grid" }) {
    return display === "list" ? (
        <Button
            align="start"
            size="lg"
            shape="square"
            variant={selectedFile.includes(file.id) ? "tonal" : "text"}
            trailingProp={sortBy && trailingText(file[sortBy])}
            icon={iconMap[file.type] || "insert_drive_file"}
            onClick={(event) => handleFileClick(event, file.id)}
            onContextMenu={(e) => handleFileClick(e, file.id, true)}
        >
            {file.name}
        </Button>
    ) : (<Card
        onClick={(event) => handleFileClick(event, file.id)}
        onContextMenu={(e) => handleFileClick(e, file.id, true)}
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
    />)
}
