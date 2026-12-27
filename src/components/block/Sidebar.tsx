import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, ScrollArea, Tooltip } from "../expressive";
import { ClipboardState, FileItem } from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import DirectoryTree from "./DirectoryTree";
import NavigationArrow from "./NavigationArrow";
import { ContextMenuTarget } from "../../api/menu";
import { usePreferences } from "../../api/preferences";
import Drives from "./Drives";

type SidebarProps = {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  openSettings?: () => void;
  openBookmark?: () => void;
  openTrash?: () => void;
  returnHome?: () => void;
  state: string;
  clipboard: ClipboardState | null;
  selectedItems: FileItem[];
  onCutSelected: () => void;
  onCopySelected: () => void;
  onCreateFolder?: () => void;
  onDeleteSelected: () => void;
  onPaste: () => void;
  onOpenSelected?: () => void;
  onContextMenu: (target: ContextMenuTarget, x: number, y: number) => void;
};

export default function Sidebar({
  mobileOpen = false,
  onCloseMobile,
  openSettings,
  openBookmark,
  openTrash,
  returnHome,
  state,
  onCutSelected,
  onCopySelected,
  onCreateFolder,
  onPaste,
  onOpenSelected,
  onContextMenu,
}: SidebarProps) {
  const { standardFolders, navigateTo } = useNavigation();
  const { t } = usePreferences();
  const [expandTree, setExpandTree] = useState(false);
  const onNavigate = (path: string) => {
    navigateTo(path);
    returnHome && returnHome();
    onCloseMobile?.();
  };

  const buttonMap: Record<
    string,
    { icon: string; label: string; action?: () => void }
  > = {
    idle: { icon: "add", label: "New Folder", action: onCreateFolder },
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
    Multiple_Folder: {
      icon: "content_cut",
      label: "Cut Folders",
      action: onCutSelected,
    },
    Multiple_File: {
      icon: "content_copy",
      label: "Copy Files",
      action: onCopySelected,
    },
    Mixed: {
      icon: "content_cut",
      label: "Cut Items",
      action: onCutSelected,
    },
    Clipboard: {
      icon: "content_paste",
      label: "Paste Here",
      action: onPaste,
    },
    Clipboard_Folder: {
      icon: "content_paste",
      label: "Paste Into Folder",
      action: onPaste,
    },
  };

  const currentButton = buttonMap[state] ?? buttonMap.idle;


  return (
    <aside
      className={`section sidebar w-72 ${mobileOpen ? "is-mobile-open" : ""}`}
    >
      <div className="sidebar-mobile-header">
        <span className="md-title-medium">{t("Navigation")}</span>
        <Button
          icon="close"
          shape="icon"
          variant="text"
          aria-label={t("Close navigation menu")}
          onClick={onCloseMobile}
        />
      </div>
      <Button
        icon={currentButton.icon}
        shape="square"
        variant="filled"
        onClick={currentButton.action}
      >
        {t(currentButton.label)}
      </Button>
      <NavigationArrow
        onNavigate={() => {
          returnHome?.();
          onCloseMobile?.();
        }}
      />
      <AnimatePresence initial={false}>
        {!expandTree && (
          <motion.section
            key="sidebar-shortcuts"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="flex flex-col overflow-hidden"
          >
            <p className="md-label-large uppercase">{t("Menu")}</p>
            <div className="flex [@media(max-height:800px)]:hidden flex-col">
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
                {t("Home")}
              </Button>
              <Button
                onClick={openBookmark}
                align="start"
                icon="bookmark"
                variant="text"
                size="lg"
              >
                {t("Bookmark")}
              </Button>
              <Button
                align="start"
                color="error"
                icon="delete"
                variant="text"
                size="lg"
                onClick={openTrash}
              >
                {t("Trash")}
              </Button>
              <Button
                align="start"
                icon="settings"
                variant="text"
                size="lg"
                onClick={openSettings}
              >
                {t("Settings")}
              </Button>
            </div>
            <div className="pt-4 hidden [@media(max-height:800px)]:flex justify-between">
              <Tooltip
                content={t("Home")}
                placement="right"
              >
                <Button
                  onClick={() =>
                    standardFolders?.home && onNavigate(standardFolders.home)
                  }
                  icon="home"
                  variant="text"
                  size="lg"
                  shape="icon"
                >
                  {t("Home")}
                </Button>
              </Tooltip>
              <Tooltip
                content={t("Bookmark")} placement="right"
              >
                <Button
                  onClick={openBookmark}
                  icon="bookmark"
                  variant="text"
                  size="lg"
                  shape="icon"
                >
                  {t("Bookmark")}
                </Button>
              </Tooltip>
              <Tooltip
                content={t("Trash")} placement="left"
              >
                <Button
                  color="error"
                  icon="delete"
                  variant="text"
                  size="lg"
                  shape="icon"
                  onClick={openTrash}
                >
                  {t("Trash")}
                </Button>
              </Tooltip>
              <Tooltip
                content={t("Settings")} placement="left"
              >
                <Button
                  icon="settings"
                  variant="text"
                  size="lg"
                  shape="icon"
                  onClick={openSettings}
                >
                  {t("Settings")}
                </Button>
              </Tooltip>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      <section className="sidebar-tree-section min-h-0 grow text-start w-full flex flex-col">
        <span className="sidebar-section-heading flex items-center gap-2">
          <p className="md-label-large grow">{t("DIRECTORIES")}</p>
          <Button
            icon={expandTree ? "unfold_less" : "unfold_more"}
            shape="icon"
            variant="text"
            size="sm"
            aria-label={t(
              expandTree ? "Collapse directory tree" : "Expand directory tree",
            )}
            title={t(
              expandTree ? "Collapse directory tree" : "Expand directory tree",
            )}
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
            onNavigate={onNavigate}
            onContextMenu={onContextMenu}
          />
        </ScrollArea>
      </section>
      <Drives onNavigate={onNavigate} />
    </aside>
  );
}
