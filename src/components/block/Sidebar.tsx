import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  ShapeContainer,
  Icon,
  LinearProgress,
  ProgressSnackbar,
  CircularProgress,
} from "../expressive";
import { FileItem } from "../../../data/file";
import DirectoryTree from "./DirectoryTree";

export default function Sidebar({ openSettings, state, setClipboard }: { openSettings?: () => void; state: string; setClipboard: React.Dispatch<React.SetStateAction<FileItem[]>> }) {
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
  const buttonMap: Record<string, { icon: string; label: string; action?: () => void }> = {
    idle: { icon: "add", label: "New File" },
    Single_Folder: { icon: "create_new_folder", label: "Open Folder" },
    Single_File: { icon: "open_in_new", label: "Open File" },
    Multiple_Folder: { icon: "content_cut", label: "Move Folders" },
    Multiple_File: { icon: "add", label: "New File" },
    Mixed: { icon: "content_cut", label: "Move Items" },
    Clipboard: { icon: "content_paste", label: "Paste Here", action: () => pasteItems() },
    Clipboard_Folder: { icon: "content_paste", label: "Paste Into Folder", action: () => pasteItems() },
  }
  const mainButton = (
    <Button
      icon={buttonMap[state].icon}
      shape="square"
      size="lg"
      variant="filled"
      onClick={buttonMap[state].action}
    >
      {buttonMap[state].label}
    </Button>
  );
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
        actionLabel={progressSnack.progress !== undefined && progressSnack.progress >= 100 ? "Tutup" : "Batal"}
        onAction={() => setProgressSnack({ open: false, progress: 0 })}
        onClose={() => setProgressSnack({ open: false, progress: 0 })}
      />
      <section className="flex items-center justify-between gap-2">
        <Button shape="icon" variant="tonal" size="sm" icon="arrow_back" />
        <Button shape="icon" variant="tonal" size="sm" icon="arrow_forward" />
        <Button shape="icon" variant="tonal" size="sm" icon="arrow_upward" />
        <Button shape="icon" variant="outlined" size="sm" icon="refresh" />
      </section>
      {mainButton}
      {!expandTree && (
        <section className="flex flex-col">
          <p className="text-lg uppercase">Shortcut</p>
          <Button align="start" icon="home" variant="text" size="lg">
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
          <Button align="start" icon="settings" variant="text" size="lg" onClick={openSettings}>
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
            aria-label={expandTree ? "Collapse directory tree" : "Expand directory tree"}
            title={expandTree ? "Collapse directory tree" : "Expand directory tree"}
            onClick={() => setExpandTree(!expandTree)}
          />
        </span>
        <div className="grow min-h-0 overflow-y-auto">
          <DirectoryTree expandTree={expandTree} />
        </div>
      </section>
      <section className="space-y-2">
        <p className="text-lg  uppercase">Storages</p>
        <Card variant="outlined" interactive>
          <CardBody>
            <div className="flex items-center gap-4">
              <ShapeContainer
                shape="squircle"
                size={48}
                bg="var(--md-sys-color-primary)"
                color="var(--md-sys-color-on-primary)"
              >
                <Icon name="folder" size={24} filled />
              </ShapeContainer>
              <h3 className="md-title-large">SSD (C:)</h3>
            </div>
            <div className="mt-4 flex flex-col gap-1">
              <LinearProgress value={(56 / 1000) * 100} />

              <p className="text-xs">
                56 GB / 1 TB Used ({(56 / 1000).toFixed(0)}%)
              </p>
            </div>
          </CardBody>
        </Card>
        <Button icon="hard_disk" variant="outlined" className="w-full" trailingProp={<CircularProgress size={24} value={50} />}>
          HDD (D:)
        </Button>
        <Button icon="hard_disk" variant="outlined" className="w-full" trailingProp={<CircularProgress size={24} value={75} />}>
          Removable Disk (E:)
        </Button>
      </section>
    </aside>
  );
}
