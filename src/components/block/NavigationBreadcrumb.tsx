import React, { useState } from "react";
import {
  AnchorRect,
  Button,
  Chip,
  Menu,
  MenuPlacement,
} from "../expressive";
import { fsApi, TreeNode } from "../../api/fs";
import { useNavigation } from "../../api/navigation";

export default function NavigationBreadcrumb() {
  const { breadcrumbs, navigateTo } = useNavigation();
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
                  label: "No subfolders",
                  icon: "folder_off",
                  disabled: true,
                },
              ]
        }
      />
      <nav className="flex gap-2 items-center flex-wrap">
        {breadcrumbs.map((crumb, i) => (
          <span key={crumb.path} className="flex items-center gap-1">
            <Chip
              icon={i === 0 ? "hard_disk" : "folder"}
              label={crumb.name}
              onClick={() => navigateTo(crumb.path)}
            />
            <Button
              shape="icon"
              onClick={(e) => openAnchoredMenu(e, "bottom-start", crumb.path)}
              size="xs"
              variant="text"
              icon="chevron_right"
            />
          </span>
        ))}
      </nav>
    </>
  );
}
