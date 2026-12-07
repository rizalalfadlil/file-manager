import React, { useState } from "react";
import { Button, Dialog, DialogOriginRect, TextField } from "./components/expressive";
import Showcase from "./Showcase";
import "./App.css";
import Sidebar from "./components/block/Sidebar";
import Items from "./components/block/Items";
import { FileItem } from "../data/file";

export default function App() {
  const [showExample, setShowExample] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogOrigin, setDialogOrigin] = useState<DialogOriginRect | null>(null);
  const [dialogTitle, setDialogTitle] = useState("Konfirmasi Expressive");
  const [file, setFile] = useState<FileItem[]>([]);
  const [clipboard, setClipboard] = useState<FileItem[]>([]);
  const openDialogFrom = (
    e: React.MouseEvent<HTMLElement>,
    title: string
  ) => {
    const r = e.currentTarget.getBoundingClientRect();
    setDialogOrigin({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    });
    setDialogTitle(title);
    setDialogOpen(true);
  };

  const state = (): string => {
    if (clipboard.length > 0) {
      if (file.length > 0 && file[0].type === "folder") {
        return "Clipboard_Folder";
      } else return "Clipboard";
    }
    if (file.length > 0) {
      if (file.length === 1) {
        return file[0].type === "folder" ? "Single_Folder" : "Single_File";
      } else if (file.length > 1) {
        if (file.every((f) => f.type === "folder")) return "Multiple_Folder";
        if (file.every((f) => f.type === "document")) return "Multiple_File";
        return "Mixed";
      }
    }
    return "idle";
  }

  return (
    <div>
      <Dialog
        maxWidth={1200}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        originRect={dialogOrigin}
        title={dialogTitle}
        actions={
          <>
            <Button variant="text" onClick={() => setDialogOpen(false)}>
              Tutup
            </Button>
          </>
        }
      >
        <TextField label="" leadingIcon="search" />
        <div className="h-[50dvh] flex items-center justify-center mt-8"><span>result will appear here</span></div>
      </Dialog>
      {showExample ? (
        <Showcase close={() => setShowExample(false)} />
      ) : (
        <div className="background h-dvh select-none flex flex-col">
          <div className="flex gap-4 h-full grow items-stretch">
            <Sidebar openSettings={() => setShowExample(true)} state={state()} setClipboard={setClipboard} />
            <div className="section grow">
              <header className="flex items-center justify-start gap-4">
                <Button
                  icon="Search"
                  size="lg"
                  align="start"
                  variant="tonal"
                  className="grow"
                  onClick={(e) => openDialogFrom(e, "Search Folder")}
                >
                  search this folder
                </Button>
                <Button icon="terminal" size="lg" align="start">
                  terminal
                </Button>
              </header>
              <main
                className="section grow overflow-hidden"
                style={{ backgroundColor: "var(--md-sys-color-background)" }}
              >
                <Items setFile={setFile} setClipboard={setClipboard} />
              </main>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
