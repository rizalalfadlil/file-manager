import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AnchorRect,
  Button,
  Chip,
  Menu,
  MenuPlacement,
  ScrollArea,
} from "../expressive";
import { fsApi, TreeNode } from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";
import { isInvalidDropTarget, useDragDrop } from "../../api/dragDrop";

export default function NavigationBreadcrumb() {
  const { breadcrumbs, navigateTo } = useNavigation();
  const { t } = usePreferences();
  const dragDrop = useDragDrop();
  const [anchoredMenu, setAnchoredMenu] = useState<{
    open: boolean;
    rect: AnchorRect | null;
    placement: MenuPlacement;
    subfolders: TreeNode[];
  }>({ open: false, rect: null, placement: "bottom-end", subfolders: [] });

  const openAnchoredMenu = async (
    e: React.MouseEvent<HTMLElement>,
    placement: MenuPlacement,
    targetPath: string,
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
      subfolders: [],
    });

    try {
      const subfolders = await fsApi.listSubdirectories(targetPath);
      setAnchoredMenu((prev) => (prev.open ? { ...prev, subfolders } : prev));
    } catch {
      // Ignore inaccessible directories
    }
  };

  return (
    <>
      <Menu
        open={anchoredMenu.open}
        anchorRect={anchoredMenu.rect}
        placement={anchoredMenu.placement}
        onClose={() => setAnchoredMenu((m) => ({ ...m, open: false }))}
        items={
          anchoredMenu.subfolders.length > 0
            ? anchoredMenu.subfolders.map((sub) => ({
              id: sub.path,
              label: sub.name,
              icon: "folder",
              onSelect: () => navigateTo(sub.path),
            }))
            : [
              {
                id: "empty",
                label: t("No subfolders"),
                icon: "folder_off",
                disabled: true,
              },
            ]
        }
      />
      <ScrollArea orientation="horizontal" className="flex gap-2 items-center overflow-x-auto w-full overflow-y-hidden p-4">
        <AnimatePresence initial={false}>
          {breadcrumbs.map((crumb, i) => {
            const isDropTarget = dragDrop?.dropTargetPath === crumb.path;
            return (
              <motion.span
                key={crumb.path}
                layout
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                data-drop-path={crumb.path}
                className={`flex items-center gap-1.5 justify-center w-fit text-nowrap rounded-full transition-colors ${
                  isDropTarget
                    ? "ring-2 ring-[var(--md-sys-color-primary)] bg-[color-mix(in_srgb,var(--md-sys-color-primary)_14%,transparent)]"
                    : ""
                }`}
                onDragOver={(e) => {
                  const dragging = dragDrop?.draggingPaths ?? [];
                  if (
                    dragging.length > 0 &&
                    isInvalidDropTarget(dragging, crumb.path)
                  ) {
                    return;
                  }
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = e.ctrlKey ? "copy" : "move";
                  if (dragDrop?.dropTargetPath !== crumb.path) {
                    dragDrop?.setDropTargetPath(crumb.path);
                  }
                }}
                onDragLeave={() => {
                  if (dragDrop?.dropTargetPath === crumb.path) {
                    dragDrop?.setDropTargetPath(null);
                  }
                }}
                onDrop={(e) => {
                  const raw = e.dataTransfer.getData("application/x-fm-paths");
                  if (!raw) return;
                  e.preventDefault();
                  e.stopPropagation();
                  dragDrop?.setDropTargetPath(null);
                  dragDrop?.setDraggingPaths([]);
                  try {
                    const sources = JSON.parse(raw) as string[];
                    if (Array.isArray(sources) && sources.length > 0) {
                      dragDrop?.handleDropFiles(
                        sources,
                        crumb.path,
                        e.ctrlKey ? "copy" : "move",
                      );
                    }
                  } catch {
                    // Ignore malformed drag payload
                  }
                }}
              >
                <Chip
                  icon={i === 0 ? "hard_disk" : "folder"}
                  label={crumb.name}
                  onClick={() => navigateTo(crumb.path)}
                />
                {i < breadcrumbs.length - 1 && (
                  <Button
                    shape="icon"
                    onClick={(e) => openAnchoredMenu(e, "bottom-start", crumb.path)}
                    size="xs"
                    variant="text"
                    icon="chevron_right"
                  />
                )}
              </motion.span>
            );
          })}
          
        </AnimatePresence>
      </ScrollArea>
    </>
  );
}
