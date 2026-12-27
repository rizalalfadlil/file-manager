import {
  Button,
  Dialog,
  LinearProgress,
  TextField,
} from "../expressive";
import type { DialogOriginRect } from "../expressive";
import { formatBytes } from "../../api/fs";
import type { ItemProperties } from "../../api/fs";
import type { ContextMenuTarget } from "../../api/menu";
import type { Translate } from "../../api/preferences";

export type PropertiesDialogItem =
  | {
      target: ContextMenuTarget;
      properties: ItemProperties;
      thumbnail: string | null;
    }
  | { target: ContextMenuTarget; error: string };

type AppDialogsProps = {
  t: Translate;
  actionDialogOrigin: DialogOriginRect | null;
  renameOpen: boolean;
  renameTargetName: string;
  renameValue: string;
  onCloseRename: () => void;
  onRenameValueChange: (value: string) => void;
  onRename: () => void;
  newFolderOpen: boolean;
  newFolderName: string;
  creatingFolder: boolean;
  onCloseNewFolder: () => void;
  onNewFolderNameChange: (value: string) => void;
  onCreateFolder: () => void;
  propertiesOpen: boolean;
  propertiesTitle: string;
  propertiesLoading: boolean;
  propertiesItems: PropertiesDialogItem[];
  formatTimestamp: (timestamp: number | null | undefined) => string;
  onCloseProperties: () => void;
};

export default function AppDialogs({
  t,
  actionDialogOrigin,
  renameOpen,
  renameTargetName,
  renameValue,
  onCloseRename,
  onRenameValueChange,
  onRename,
  newFolderOpen,
  newFolderName,
  creatingFolder,
  onCloseNewFolder,
  onNewFolderNameChange,
  onCreateFolder,
  propertiesOpen,
  propertiesTitle,
  propertiesLoading,
  propertiesItems,
  formatTimestamp,
  onCloseProperties,
}: AppDialogsProps) {
  return (
    <>
      <Dialog
        open={renameOpen}
        onClose={onCloseRename}
        originRect={actionDialogOrigin}
        title={t("Rename {name}", { name: renameTargetName })}
        actions={
          <>
            <Button onClick={onRename}>{t("Rename")}</Button>
            <Button variant="text" onClick={onCloseRename}>
              {t("Cancel")}
            </Button>
          </>
        }
      >
        <TextField
          label=""
          leadingIcon="edit"
          value={renameValue}
          onChange={(event) => onRenameValueChange(event.target.value)}
        />
      </Dialog>

      <Dialog
        open={newFolderOpen}
        onClose={onCloseNewFolder}
        icon="create_new_folder"
        title={t("New Folder")}
        actions={
          <>
            <Button
              onClick={onCreateFolder}
              disabled={creatingFolder || !newFolderName.trim()}
            >
              {t("Create")}
            </Button>
            <Button variant="text" onClick={onCloseNewFolder}>
              {t("Cancel")}
            </Button>
          </>
        }
      >
        <TextField
          label={t("Folder name")}
          leadingIcon="create_new_folder"
          autoFocus
          value={newFolderName}
          onChange={(event) => onNewFolderNameChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && newFolderName.trim()) {
              onCreateFolder();
            }
          }}
        />
      </Dialog>

      <Dialog
        open={propertiesOpen}
        onClose={onCloseProperties}
        originRect={actionDialogOrigin}
        title={propertiesTitle}
        maxWidth={720}
        actions={
          <Button onClick={onCloseProperties}>{t("OK")}</Button>
        }
      >
        {propertiesLoading ? (
          <LinearProgress />
        ) : (
          <div className="flex flex-col gap-6 max-h-[60dvh] overflow-y-auto">
            {propertiesItems.map((item) => (
              <section key={item.target.path}>
                {"error" in item ? (
                  <p className="text-sm text-error">
                    {item.target.name}: {item.error}
                  </p>
                ) : (
                  <>
                    {item.thumbnail && (
                      <img
                        src={item.thumbnail}
                        alt={item.properties.name}
                        className="w-full h-40 object-contain rounded-md mb-4"
                      />
                    )}
                    <table className="w-full text-sm">
                      <tbody>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Name")}
                          </td>
                          <td className="break-all">
                            {item.properties.name}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Path")}
                          </td>
                          <td className="break-all">
                            {item.properties.path}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Type")}
                          </td>
                          <td>
                            {t(
                              item.properties.type === "folder"
                                ? "Folder"
                                : `${item.properties.type[0]?.toUpperCase() ?? ""}${item.properties.type.slice(1)}`,
                            )}
                            {item.properties.extension
                              ? ` (.${item.properties.extension})`
                              : ""}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Size")}
                          </td>
                          <td>
                            {item.properties.is_dir
                              ? t("{count} items", {
                                  count: item.properties.item_count ?? 0,
                                })
                              : formatBytes(item.properties.size)}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Created")}
                          </td>
                          <td>
                            {formatTimestamp(item.properties.created)}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Last Modified")}
                          </td>
                          <td>
                            {formatTimestamp(item.properties.modified)}
                          </td>
                        </tr>
                        <tr>
                          <td className="font-semibold pr-4 py-1">
                            {t("Permissions")}
                          </td>
                          <td>{item.properties.permissions || "-"}</td>
                        </tr>
                      </tbody>
                    </table>
                  </>
                )}
              </section>
            ))}
          </div>
        )}
      </Dialog>
    </>
  );
}
