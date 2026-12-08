import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  ShapeContainer,
  Icon,
  ProgressSnackbar,
  CircularProgress,
  LinearProgress,
  ScrollArea,
} from "../expressive";
import { FileItem, formatBytes } from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import DirectoryTree from "./DirectoryTree";
import NavigationArrow from "./NavigationArrow";
import { ContextMenuTarget } from "../../api/menu";

type SidebarProps = {
  openSettings?: () => void;
  state: string;
  setClipboard: React.Dispatch<React.SetStateAction<FileItem[]>>;
  onOpenSelected?: () => void;
  onContextMenu: (target: ContextMenuTarget, x: number, y: number) => void;
};

export default function Sidebar({
  openSettings,
  state,
  setClipboard,
  onOpenSelected,
  onContextMenu,
}: SidebarProps) {
  const { standardFolders, drives, navigateTo: onNavigate } = useNavigation();
  const [expandTree, setExpandTree] = useState(false);
  const [progressSnack, setProgressSnack] = useState<{
    open: boolean;
    progress?: number;
  }>({ open: false, progress: 0 });

  const pasteItems = () => {
    setClipboard([]);
    setProgressSnack({ open: true, progress: 0 });
  };

  useEffect(() => {
    if (!progressSnack.open || progressSnack.progress === undefined) return;
    if (progressSnack.progress >= 100) return;
    const timer = window.setInterval(() => {
      setProgressSnack((prev) => {
        if (!prev.open || prev.progress === undefined) return prev;
        const next = Math.min(100, prev.progress + 4);
        return { ...prev, progress: next };
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [progressSnack.open, progressSnack.progress]);

  const buttonMap: Record<
    string,
    { icon: string; label: string; action?: () => void }
  > = {
    idle: { icon: "add", label: "New File" },
    Single_Folder: {
      icon: "folder_open",
      label: "Open Folder",
      action: onOpenSelected,
    },
    Single_File: {
      icon: "open_in_new",
      label: "Open File",
      action: onOpenSelected,
    },
    Multiple_Folder: { icon: "content_cut", label: "Move Folders" },
    Multiple_File: { icon: "add", label: "New File" },
    Mixed: { icon: "content_cut", label: "Move Items" },
    Clipboard: {
      icon: "content_paste",
      label: "Paste Here",
      action: () => pasteItems(),
    },
    Clipboard_Folder: {
      icon: "content_paste",
      label: "Paste Into Folder",
      action: () => pasteItems(),
    },
  };

  const currentButton = buttonMap[state] ?? buttonMap.idle;
  const primaryDrive = drives[0];
  const secondaryDrives = drives.slice(1);

  return (
    <aside className="section sidebar w-72">
      <ProgressSnackbar
        open={progressSnack.open}
        progress={progressSnack.progress}
        icon="cloud_upload"
        message={
          progressSnack.progress === undefined
            ? "Menyinkronkan folder..."
            : progressSnack.progress >= 100
              ? "Unggahan selesai!"
              : "Mengunggah aset proyek..."
        }
        subMessage={
          progressSnack.progress === undefined
            ? "Menunggu respons server"
            : progressSnack.progress >= 100
              ? "Semua file tersimpan"
              : "3 dari 5 file"
        }
        actionLabel={
          progressSnack.progress !== undefined && progressSnack.progress >= 100
            ? "Tutup"
            : "Batal"
        }
        onAction={() => setProgressSnack({ open: false, progress: 0 })}
        onClose={() => setProgressSnack({ open: false, progress: 0 })}
      />
      
      <Button
        icon={currentButton.icon}
        shape="square"
        size="lg"
        variant="filled"
        onClick={currentButton.action}
      >
        {currentButton.label}
      </Button>
      <NavigationArrow/>
      {!expandTree && (
        <section className="flex flex-col">
          <p className="text-lg uppercase">Shortcut</p>
          <Button
            align="start"
            icon="home"
            variant="text"
            size="lg"
            disabled={!standardFolders?.home}
            onClick={() =>
              standardFolders?.home && onNavigate(standardFolders.home)
            }
          >
            Home
          </Button>
          <Button align="start" icon="history" variant="text" size="lg">
            Recent
          </Button>
          <Button
            align="start"
            color="error"
            icon="delete"
            variant="text"
            size="lg"
          >
            Trash
          </Button>
          <Button
            align="start"
            icon="settings"
            variant="text"
            size="lg"
            onClick={openSettings}
          >
            Settings
          </Button>
        </section>
      )}
      <section className="sidebar-tree-section min-h-0 grow text-start w-full flex flex-col">
        <span className="sidebar-section-heading flex items-center gap-2">
          <p className="md-label-large grow">DIRECTORIES</p>
          <Button
            icon={expandTree ? "unfold_less" : "unfold_more"}
            shape="icon"
            variant="text"
            size="sm"
            aria-label={
              expandTree ? "Collapse directory tree" : "Expand directory tree"
            }
            title={
              expandTree ? "Collapse directory tree" : "Expand directory tree"
            }
            onClick={() => setExpandTree(!expandTree)}
          />
        </span>
        <ScrollArea
          maxHeight="100%"
          maxStretch={0.06}
          className="sidebar-tree-scroll"
        >
          <DirectoryTree
            expandTree={expandTree}
            onContextMenu={onContextMenu}
          />
        </ScrollArea>
      </section>
      <section className="space-y-2">
        <p className="text-lg uppercase">Storages</p>
        {primaryDrive && (
          <Card
            variant="outlined"
            interactive
            onClick={() => onNavigate(primaryDrive.mount_point)}
          >
            <CardBody>
              <div className="flex items-center gap-4">
                <ShapeContainer
                  shape="squircle"
                  size={48}
                  bg="var(--md-sys-color-primary)"
                  color="var(--md-sys-color-on-primary)"
                >
                  <Icon name="hard_disk" size={24} filled />
                </ShapeContainer>
                <div className="min-w-0">
                  <h3 className="md-title-large truncate">
                    {primaryDrive.name === primaryDrive.mount_point
                      ? primaryDrive.mount_point
                      : `${primaryDrive.name} (${primaryDrive.mount_point.replace(/[\\/]+$/, "")})`}
                  </h3>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-1">
                {(() => {
                  const pct =
                    primaryDrive.total_space > 0
                      ? Math.round(
                          (primaryDrive.used_space / primaryDrive.total_space) *
                            100,
                        )
                      : 0;
                  return (
                    <>
                      <LinearProgress variant="wavy" value={pct} />
                      <p className="text-xs">
                        {formatBytes(primaryDrive.used_space)} /{" "}
                        {formatBytes(primaryDrive.total_space)} Used ({pct}%)
                      </p>
                    </>
                  );
                })()}
              </div>
            </CardBody>
          </Card>
        )}
        {secondaryDrives.map((drive) => {
          const pct =
            drive.total_space > 0
              ? Math.round((drive.used_space / drive.total_space) * 100)
              : 0;
          const label =
            drive.name === drive.mount_point
              ? drive.mount_point
              : `${drive.name} (${drive.mount_point.replace(/[\\/]+$/, "")})`;
          return (
            <Button
              key={drive.mount_point}
              icon="hard_disk"
              variant="outlined"
              className="w-full"
              onClick={() => onNavigate(drive.mount_point)}
              trailingProp={<CircularProgress size={24} value={pct} />}
            >
              {label}
            </Button>
          );
        })}
      </section>
    </aside>
  );
}
