import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "../expressive";
import { fsApi, TreeNode } from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import { ContextMenuTarget } from "../../api/menu";
import { usePreferences } from "../../api/preferences";
import { isInvalidDropTarget, useDragDrop } from "../../api/dragDrop";

type DirectoryTreeProps = {
  expandTree: boolean;
  onNavigate?: (path: string) => void;
  onContextMenu: (target: ContextMenuTarget, x: number, y: number) => void;
};

function TreeBranchItem({
  node,
  currentPath,
  onNavigate,
  onContextMenu,
  defaultIcon = "folder",
}: {
  node: TreeNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  onContextMenu: (target: ContextMenuTarget, x: number, y: number) => void;
  defaultIcon?: string;
}) {
  const { t } = usePreferences();
  const [expanded, setExpanded] = useState(false);
  const [children, setChildren] = useState<TreeNode[] | null>(null);
  const [loading, setLoading] = useState(false);
  const dragDrop = useDragDrop();

  const isSelected = currentPath === node.path;
  const isDropTarget = dragDrop?.dropTargetPath === node.path;

  const toggleExpand = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !expanded;
    setExpanded(next);
    if (next && children === null && !loading) {
      setLoading(true);
      try {
        const subs = await fsApi.listSubdirectories(node.path);
        setChildren(subs);
      } catch {
        setChildren([]);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div>
      <div
        className={`sidebar-tree__item ${isSelected ? "is-selected" : ""} ${
          isDropTarget
            ? "ring-2 ring-[var(--md-sys-color-primary)] bg-[color-mix(in_srgb,var(--md-sys-color-primary)_14%,transparent)]"
            : ""
        }`}
        data-drop-path={node.path}
        aria-current={isSelected ? "page" : undefined}
        onClick={() => onNavigate(node.path)}
        onDragOver={(e) => {
          const dragging = dragDrop?.draggingPaths ?? [];
          if (dragging.length > 0 && isInvalidDropTarget(dragging, node.path)) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = e.ctrlKey ? "copy" : "move";
          if (dragDrop?.dropTargetPath !== node.path) {
            dragDrop?.setDropTargetPath(node.path);
          }
        }}
        onDragLeave={() => {
          if (dragDrop?.dropTargetPath === node.path) {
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
                node.path,
                e.ctrlKey ? "copy" : "move",
              );
            }
          } catch {
            // Ignore malformed drag payload
          }
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onContextMenu(
            {
              name: node.name,
              path: node.path,
              kind: node.kind === "drive" ? "drive" : "folder",
              type: node.kind === "drive" ? "drive" : "folder",
            },
            event.clientX,
            event.clientY,
          );
        }}
      >
        <Icon name={defaultIcon} size={18} filled={isSelected} />
        <span className="truncate">{node.name}</span>
        {node.has_children && (
          <motion.span
            className="sidebar-tree__disclosure inline-flex items-center"
            onClick={toggleExpand}
            role="button"
            aria-label={t(
              expanded ? "Collapse {name}" : "Expand {name}",
              { name: node.name },
            )}
            aria-expanded={expanded}
            animate={{ rotate: expanded ? 90 : 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          >
            <Icon name="chevron_right" size={18} />
          </motion.span>
        )}
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            className="sidebar-tree__branch"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            style={{ overflow: "hidden" }}
          >
            {loading && (
              <div className="sidebar-tree__item opacity-60">
                <span className="text-xs">{t("Loading...")}</span>
              </div>
            )}
            {children?.map((child) => (
              <TreeBranchItem
                key={child.path}
                node={child}
                currentPath={currentPath}
                onNavigate={onNavigate}
                onContextMenu={onContextMenu}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function DirectoryTree({
  expandTree,
  onNavigate: onNavigateProp,
  onContextMenu,
}: DirectoryTreeProps) {
  const { currentPath, standardFolders, drives, navigateTo } = useNavigation();
  const onNavigate = onNavigateProp ?? navigateTo;
  const { t } = usePreferences();
  const [pcExpanded, setPcExpanded] = useState(true);

  useEffect(() => {
    if (expandTree) {
      setPcExpanded(true);
    }
  }, [expandTree]);

  const pinnedFolders: { label: string; path: string; icon: string }[] = [
    { label: t("Desktop"), path: standardFolders?.desktop ?? "", icon: "desktop_windows" },
    { label: t("Documents"), path: standardFolders?.documents ?? "", icon: "folder" },
    { label: t("Downloads"), path: standardFolders?.downloads ?? "", icon: "download" },
    { label: t("Pictures"), path: standardFolders?.pictures ?? "", icon: "image" },
    { label: t("Videos"), path: standardFolders?.videos ?? "", icon: "video_file" },
    { label: t("Music"), path: standardFolders?.music ?? "", icon: "audio_file" },
  ].filter((f) => Boolean(f.path));

  return (
    <nav className="sidebar-tree" aria-label={t("Directory tree")}>
      {pinnedFolders.length > 0 && (
        <div className="mb-2">
          {pinnedFolders.map((folder) => (
            <TreeBranchItem
              key={folder.path}
              node={{
                name: folder.label,
                path: folder.path,
                has_children: true,
                kind: "folder",
              }}
              currentPath={currentPath}
              onNavigate={onNavigate}
              onContextMenu={onContextMenu}
              defaultIcon={folder.icon}
            />
          ))}
        </div>
      )}

      <div
        className="sidebar-tree__item"
        onClick={() => setPcExpanded((prev) => !prev)}
        aria-expanded={pcExpanded}
      >
        <Icon name="computer" size={18} />
        <span>{t("This PC")}</span>
        <motion.span
          className="sidebar-tree__disclosure inline-flex items-center"
          animate={{ rotate: pcExpanded ? 90 : 0 }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        >
          <Icon name="chevron_right" size={18} />
        </motion.span>
      </div>

      <AnimatePresence initial={false}>
        {pcExpanded && (
          <motion.div
            className="sidebar-tree__branch"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            style={{ overflow: "hidden" }}
          >
            {drives.map((drive) => (
              <TreeBranchItem
                key={drive.mount_point}
                node={{
                  name:
                    drive.name === drive.mount_point
                      ? drive.mount_point
                      : `${drive.name} (${drive.mount_point.replace(/[\\/]+$/, "")})`,
                  path: drive.mount_point,
                  has_children: true,
                  kind: "drive",
                }}
                currentPath={currentPath}
                onNavigate={onNavigate}
                onContextMenu={onContextMenu}
                defaultIcon={drive.is_removable ? "usb" : "hard_disk"}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
