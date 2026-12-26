import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Button,
  ButtonGroup,
  Dialog,
  Icon,
  LinearProgress,
  ProgressSnackbar,
  ScrollArea,
  Snackbar,
  Tooltip,
} from "../expressive";
import {
  FileItem,
  formatBytes,
  fsApi,
  LargeFileScanBatch,
  StandardFolders,
  TrashItem,
} from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";
import { getItemBorderRadius } from "./File";
import "./Trash.css";

type TabId = "large" | "trash";
type ConfirmationMode = "move" | "permanent" | "empty" | null;
type ScanState = "scanning" | "complete" | "cancelled" | "failed";

const MINIMUM_FILE_SIZE = 500 * 1024 * 1024;
const DIRECTORY_BATCH_SIZE = 24;

const STANDARD_FOLDER_KEYS = [
  "desktop",
  "documents",
  "downloads",
  "pictures",
  "videos",
  "music",
] as const;

const FILE_ICONS: Record<string, string> = {
  archive: "folder_zip",
  audio: "audio_file",
  code: "code",
  document: "description",
  executable: "terminal",
  folder: "folder",
  image: "image",
  other: "draft",
  presentation: "co_present",
  spreadsheet: "table",
  text: "text_snippet",
  video: "video_file",
};

function fileTypeLabel(file: FileItem, t: (key: string) => string) {
  if (file.is_dir) return t("Folder");
  return t(`${file.type[0]?.toUpperCase() ?? ""}${file.type.slice(1)}`);
}

export default function Trash() {
  const { standardFolders } = useNavigation();
  const { language, t } = usePreferences();
  const [currentTab, setCurrentTab] = useState<TabId>("trash");
  const [largeFiles, setLargeFiles] = useState<FileItem[]>([]);
  const [largeSelection, setLargeSelection] = useState<string[]>([]);
  const [scanState, setScanState] = useState<ScanState>("scanning");
  const [scanWarnings, setScanWarnings] = useState<
    LargeFileScanBatch["warnings"]
  >([]);
  const [scannedDirectories, setScannedDirectories] = useState(0);
  const scanCancelled = useRef(false);
  const initialScanStarted = useRef(false);

  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [trashSelection, setTrashSelection] = useState<string[]>([]);
  const [trashLoading, setTrashLoading] = useState(true);
  const [trashError, setTrashError] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationMode>(null);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    icon?: string;
  }>({ open: false, message: "" });

  const locale = language === "id" ? "id-ID" : "en-US";
  const tabs = [
    { value: "trash", label: t("Trash") },
    { value: "large", label: t("Large files") },
  ];

  const selectedLargeFiles = useMemo(
    () => largeFiles.filter((file) => largeSelection.includes(file.path)),
    [largeFiles, largeSelection],
  );
  const selectedTrashItems = useMemo(
    () => trashItems.filter((item) => trashSelection.includes(item.id)),
    [trashItems, trashSelection],
  );
  const notify = (message: string, icon?: string) => {
    setSnackbar({ open: true, message, icon });
  };

  const refreshTrash = useCallback(async () => {
    setTrashLoading(true);
    setTrashError(null);
    try {
      const listedItems = await fsApi.listTrash();
      listedItems.sort((left, right) => right.time_deleted - left.time_deleted);
      setTrashItems(listedItems);
      setTrashSelection([]);
    } catch (error) {
      const message = t("Could not load Trash: {error}", {
        error: String(error),
      });
      setTrashItems([]);
      setTrashSelection([]);
      setTrashError(message);
      notify(message, "error");
    } finally {
      setTrashLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refreshTrash();
  }, [refreshTrash]);

  const runOperation = async (
    message: string,
    successMessage: string,
    icon: string,
    operation: () => Promise<void>,
  ) => {
    setBusyMessage(message);
    try {
      await operation();
      notify(successMessage, icon);
      return true;
    } catch (error) {
      notify(
        t("Operation failed: {error}", { error: String(error) }),
        "error",
      );
      return false;
    } finally {
      setBusyMessage(null);
    }
  };

  const runLargeFileScan = useCallback(async () => {
    scanCancelled.current = false;
    setScanState("scanning");
    setScanWarnings([]);
    setScannedDirectories(0);
    setLargeFiles([]);
    setLargeSelection([]);

    try {
      const folders: StandardFolders =
        standardFolders ?? (await fsApi.getStandardFolders());
      const missingFolders = STANDARD_FOLDER_KEYS.filter(
        (key) => !folders[key],
      ).map((key) => ({
        path: t(key[0].toUpperCase() + key.slice(1)),
        error: t("Folder is unavailable"),
      }));
      const initialDirectories = [
        ...new Set(
          STANDARD_FOLDER_KEYS
            .map((key) => folders[key])
            .filter((path): path is string => Boolean(path)),
        ),
      ];

      if (initialDirectories.length === 0) {
        throw new Error(t("No standard user folders are available"));
      }

      let pendingDirectories = initialDirectories;
      let scanned = 0;
      let warnings = missingFolders;
      const results = new Map<string, FileItem>();
      setScanWarnings(warnings);

      while (pendingDirectories.length && !scanCancelled.current) {
        const batch = await fsApi.scanLargeFilesBatch(
          pendingDirectories.slice(0, DIRECTORY_BATCH_SIZE),
          MINIMUM_FILE_SIZE,
        );
        scanned += batch.scanned_directories;
        pendingDirectories = batch.pending_directories;
        warnings = [...warnings, ...batch.warnings];
        for (const file of batch.files) results.set(file.path, file);

        setScannedDirectories(scanned);
        setScanWarnings(warnings);
        setLargeFiles(
          [...results.values()].sort((left, right) => right.size - left.size),
        );
      }

      setScanState(scanCancelled.current ? "cancelled" : "complete");
      if (scanCancelled.current) {
        notify(t("Scan cancelled; showing results found so far"), "info");
      }
    } catch (error) {
      setScanState("failed");
      notify(t("Could not scan folders: {error}", { error: String(error) }), "error");
    }
  }, [standardFolders, t]);

  useEffect(() => {
    if (initialScanStarted.current) return;
    initialScanStarted.current = true;
    void runLargeFileScan();
  }, [runLargeFileScan]);

  const moveRecommendationsToTrash = async () => {
    const paths = selectedLargeFiles.map((file) => file.path);
    setConfirmation(null);
    if (!paths.length) return;

    const succeeded = await runOperation(
      t("Moving files to Trash..."),
      t("{count} files moved to Trash", { count: paths.length }),
      "delete",
      async () => {
        await fsApi.deleteToTrash(paths);
        setLargeFiles((current) =>
          current.filter((file) => !paths.includes(file.path)),
        );
        setLargeSelection([]);
      },
    );
    if (succeeded) void refreshTrash();
  };

  const restoreSelected = async () => {
    const ids = selectedTrashItems.map((item) => item.id);
    if (!ids.length) return;
    const succeeded = await runOperation(
      t("Restoring items..."),
      t("{count} items restored", { count: ids.length }),
      "undo",
      () => fsApi.restoreFromTrash(ids),
    );
    if (succeeded) void refreshTrash();
  };

  const permanentlyDelete = async (emptyAll: boolean) => {
    const items = emptyAll ? trashItems : selectedTrashItems;
    const ids = items.map((item) => item.id);
    setConfirmation(null);
    if (!ids.length) return;
    const succeeded = await runOperation(
      emptyAll ? t("Emptying Trash...") : t("Permanently deleting items..."),
      emptyAll
        ? t("Trash emptied")
        : t("{count} items permanently deleted", { count: ids.length }),
      "delete",
      () => fsApi.deleteFromTrash(ids),
    );
    if (succeeded) void refreshTrash();
  };

  const toggleSelection = (
    selected: string[],
    setSelected: (value: string[]) => void,
    id: string,
  ) => {
    setSelected(
      selected.includes(id)
        ? selected.filter((itemId) => itemId !== id)
        : [...selected, id],
    );
  };

  const toggleAllLargeFiles = () => {
    setLargeSelection(
      largeSelection.length === largeFiles.length
        ? []
        : largeFiles.map((file) => file.path),
    );
  };

  const toggleAllTrashItems = () => {
    setTrashSelection(
      trashSelection.length === trashItems.length
        ? []
        : trashItems.map((item) => item.id),
    );
  };

  const confirmationTitle =
    confirmation === "move"
      ? t("Move selected files to Trash?")
      : confirmation === "empty"
        ? t("Empty Trash permanently?")
        : t("Permanently delete selected items?");
  const confirmationDescription =
    confirmation === "move"
      ? t("Moved files can be restored from Trash.")
      : confirmation === "empty"
        ? t("This permanently deletes all {count} items in Trash. This cannot be undone.", {
            count: trashItems.length,
          })
        : t("This permanently deletes {count} selected items. This cannot be undone.", {
            count: selectedTrashItems.length,
          });

  return (
    <>
      <ScrollArea maxHeight="100%" className="trash-page-scroll h-full min-h-0">
        <header className="trash-page__header">
          <div className="min-w-0">
            <h1 className="md-headline-small">{t("Trash & cleanup")}</h1>
            <p className="md-body-medium opacity-70">
              {t("Review large files and manage items already in Trash.")}
            </p>
          </div>
        </header>

        <div className="trash-page__tabs">
          <ButtonGroup
            options={tabs}
            value={currentTab}
            onChange={(value) => {
              if (value === "large" || value === "trash") setCurrentTab(value);
            }}
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {currentTab === "large" ? (
            <motion.section
              key="large-files"
              className="trash-page__panel flex min-h-0 flex-col gap-4"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >

              {scanState === "scanning" && (
                <div className="trash-page__scan-status">
                  <LinearProgress variant="wavy" />
                  <span>
                    {t("Folders scanned: {count}", {
                      count: scannedDirectories,
                    })}
                  </span>
                </div>
              )}

              {scanWarnings.length > 0 && (
                <details className="trash-page__warnings">
                  <summary>
                    {t("Some folders could not be scanned ({count})", {
                      count: scanWarnings.length,
                    })}
                  </summary>
                  <ScrollArea
                    maxHeight={180}
                    className="trash-page__warnings-scroll"
                  >
                    <ul>
                      {scanWarnings.map((warning, index) => (
                        <li key={`${warning.path}-${index}`}>
                          <span>{warning.path}</span>
                          <span>{warning.error}</span>
                        </li>
                      ))}
                    </ul>
                  </ScrollArea>
                </details>
              )}

              {largeFiles.length > 0 && (
                <div className="trash-page__actions">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="text"
                      onClick={toggleAllLargeFiles}
                    >
                      {largeSelection.length === largeFiles.length
                        ? t("Deselect all")
                        : t("Select all")}
                    </Button>
                    <span className="md-body-small opacity-70">
                      {t("{count} files found", { count: largeFiles.length })}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="danger"
                      icon="delete"
                      shape="icon"
                      disabled={!largeSelection.length || Boolean(busyMessage)}
                      onClick={() => setConfirmation("move")}
                    >
                      {t("Move selected to Trash")} ({largeSelection.length})
                    </Button>
                    <Button
                      icon={scanState === "scanning" ? "sync" : "refresh"}
                      variant="outlined"
                      shape="icon"
                      disabled={
                        scanState === "scanning" || Boolean(busyMessage)
                      }
                      onClick={() => void runLargeFileScan()}
                    >
                      {scanState === "scanning"
                        ? t("Scanning...")
                        : scanState === "complete" || scanState === "cancelled"
                          ? t("Scan again")
                          : t("Scan folders")}
                    </Button>
                  </div>
                </div>
              )}

              {largeFiles.length > 0 ? (
                <div className="trash-page__list" role="list">
                  {largeFiles.map((file, index) => {
                    const selected = largeSelection.includes(file.path);
                    return (
                      <motion.article
                        key={file.path}
                        role="listitem"
                        className={`md-file-item trash-file-row flex w-full min-h-11 items-center gap-3 px-4 py-2${selected ? " is-selected" : ""}`}
                        style={{
                          borderRadius: getItemBorderRadius(
                            "list",
                            index,
                            largeFiles.length,
                            1,
                          ),
                        }}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.16,
                          delay: Math.min(index * 0.025, 0.2),
                        }}
                        onClick={() =>
                          toggleSelection(
                            largeSelection,
                            setLargeSelection,
                            file.path,
                          )
                        }
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          aria-label={t("Select {name}", { name: file.name })}
                          onClick={(event) => event.stopPropagation()}
                          onChange={() =>
                            toggleSelection(
                              largeSelection,
                              setLargeSelection,
                              file.path,
                            )
                          }
                        />
                        <span
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor:
                              "var(--md-sys-color-surface-container)",
                          }}
                        >
                          <Icon
                            name={FILE_ICONS[file.type] ?? "draft"}
                            size={20}
                            style={{
                              color: "var(--md-sys-color-primary)",
                            }}
                          />
                        </span>
                        <Tooltip
                          className="min-w-0 flex-1"
                          placement="top"
                          content={file.name}
                          supportingText={
                            <span className="flex flex-col gap-1">
                              <span className="break-all">{file.path}</span>
                              <span>
                                {formatBytes(file.size)} ·{" "}
                                {fileTypeLabel(file, t)}
                              </span>
                            </span>
                          }
                        >
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {file.name}
                          </span>
                        </Tooltip>
                      </motion.article>
                    );
                  })}
                </div>
              ) : scanState === "complete" ? (
                <div className="trash-page__empty">
                  <Icon name="check_circle" size={36} />
                  <strong>{t("No large files found")}</strong>
                  <span>
                    {t(
                      "No files of 500 MB or larger were found in the scanned folders.",
                    )}
                  </span>
                </div>
              ) : scanState === "failed" ? (
                <div className="trash-page__empty">
                  <Icon name="error" size={36} />
                  <strong>{t("The scan could not be completed")}</strong>
                </div>
              ) : scanState === "cancelled" ? (
                <div className="trash-page__empty">
                  <Icon name="pause_circle" size={36} />
                  <strong>{t("Scan cancelled")}</strong>
                  <span>
                    {t("Results found before cancellation are still shown.")}
                  </span>
                </div>
              ) : null}
            </motion.section>
          ) : (
            <motion.section
              key="trash-items"
              className="trash-page__panel flex min-h-0 flex-col gap-4"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <div className="trash-page__actions">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="text"
                    size="xs"
                    disabled={
                      !trashItems.length || trashLoading || !!trashError
                    }
                    onClick={toggleAllTrashItems}
                  >
                    {trashSelection.length === trashItems.length
                      ? t("Deselect all")
                      : t("Select all")}
                  </Button>
                  <span className="md-body-small opacity-70">
                    {t("{count} items in Trash", { count: trashItems.length })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    icon="refresh"
                    shape="icon"
                    variant="text"
                    aria-label={t("Refresh Trash")}
                    disabled={
                      trashLoading || !!trashError || Boolean(busyMessage)
                    }
                    onClick={() => void refreshTrash()}
                  />
                  <Button
                    icon="restore"
                    variant="tonal"
                    disabled={
                      !trashSelection.length ||
                      !!trashError ||
                      Boolean(busyMessage)
                    }
                    onClick={() => void restoreSelected()}
                  >
                    {t("Restore selected")}
                  </Button>
                  <Button
                    icon="delete_forever"
                    variant="outlined"
                    disabled={
                      !trashSelection.length ||
                      !!trashError ||
                      Boolean(busyMessage)
                    }
                    onClick={() => setConfirmation("permanent")}
                  >
                    {t("Delete permanently")}
                  </Button>
                  <Button
                    icon="delete_sweep"
                    variant="filled"
                    disabled={
                      !trashItems.length || !!trashError || Boolean(busyMessage)
                    }
                    onClick={() => setConfirmation("empty")}
                  >
                    {t("Empty Trash")}
                  </Button>
                </div>
              </div>

              {trashLoading && <LinearProgress variant="wavy" />}
              {trashError ? (
                <div className="trash-page__empty">
                  <Icon name="error" size={36} />
                  <strong>{trashError}</strong>
                  <Button variant="tonal" onClick={() => void refreshTrash()}>
                    {t("Try again")}
                  </Button>
                </div>
              ) : trashItems.length > 0 ? (
                <div className="trash-page__list" role="list">
                  {trashItems.map((item, index) => {
                    const selected = trashSelection.includes(item.id);
                    const deletedDate =
                      item.time_deleted > 0
                        ? new Date(item.time_deleted * 1000).toLocaleString(
                            locale,
                          )
                        : t("Date unavailable");
                    const sizeText =
                      item.size_bytes !== null
                        ? formatBytes(item.size_bytes)
                        : t("{count} items", {
                            count: item.entry_count ?? 0,
                          });
                    return (
                      <motion.article
                        key={item.id}
                        role="listitem"
                        className={`md-file-item trash-file-row flex w-full min-h-11 items-center gap-3 px-4 py-2${selected ? " is-selected" : ""}`}
                        style={{
                          borderRadius: getItemBorderRadius(
                            "list",
                            index,
                            trashItems.length,
                            1,
                          ),
                        }}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.16,
                          delay: Math.min(index * 0.025, 0.2),
                        }}
                        onClick={() =>
                          toggleSelection(
                            trashSelection,
                            setTrashSelection,
                            item.id,
                          )
                        }
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          aria-label={t("Select {name}", { name: item.name })}
                          onClick={(event) => event.stopPropagation()}
                          onChange={() =>
                            toggleSelection(
                              trashSelection,
                              setTrashSelection,
                              item.id,
                            )
                          }
                        />
                        <span
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor:
                              "var(--md-sys-color-surface-container)",
                          }}
                        >
                          <Icon
                            name="delete"
                            size={20}
                            style={{
                              color: "var(--md-sys-color-primary)",
                            }}
                          />
                        </span>
                        <Tooltip
                          className="min-w-0 flex-1"
                          placement="top"
                          content={item.name}
                          supportingText={
                            <span className="flex flex-col gap-1">
                              <span className="break-all">
                                {t("Original location")}: {item.original_path}
                              </span>
                              <span>
                                {sizeText} · {deletedDate}
                              </span>
                            </span>
                          }
                        >
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {item.name}
                          </span>
                        </Tooltip>
                      </motion.article>
                    );
                  })}
                </div>
              ) : !trashLoading ? (
                <div className="trash-page__empty">
                  <Icon name="delete_outline" size={36} />
                  <strong>{t("Trash is empty")}</strong>
                  <span>{t("Items you move to Trash will appear here.")}</span>
                </div>
              ) : null}
            </motion.section>
          )}
        </AnimatePresence>
      </ScrollArea>

      <Dialog
        open={confirmation !== null}
        onClose={() => setConfirmation(null)}
        icon={confirmation === "move" ? "delete" : "warning"}
        title={confirmationTitle}
        description={confirmationDescription}
        closeOnBackdrop={!busyMessage}
        actions={
          <>
            <Button
              variant="text"
              disabled={Boolean(busyMessage)}
              onClick={() => setConfirmation(null)}
            >
              {t("Cancel")}
            </Button>
            <Button
              icon={confirmation === "move" ? "delete" : "delete_forever"}
              disabled={Boolean(busyMessage)}
              onClick={() => {
                if (confirmation === "move") {
                  void moveRecommendationsToTrash();
                } else if (confirmation === "permanent") {
                  void permanentlyDelete(false);
                } else if (confirmation === "empty") {
                  void permanentlyDelete(true);
                }
              }}
            >
              {confirmation === "move"
                ? t("Move to Trash")
                : t("Delete permanently")}
            </Button>
          </>
        }
      />

      <ProgressSnackbar
        open={Boolean(busyMessage) || scanState === "scanning"}
        message={busyMessage ?? t("Scanning standard folders...")}
        subMessage={
          scanState === "scanning"
            ? t("Folders scanned: {count}", { count: scannedDirectories })
            : undefined
        }
        actionLabel={scanState === "scanning" ? t("Cancel scan") : undefined}
        onAction={() => {
          scanCancelled.current = true;
        }}
      />
      <Snackbar
        open={snackbar.open}
        message={snackbar.message}
        icon={snackbar.icon}
        onClose={() => setSnackbar((current) => ({ ...current, open: false }))}
      />
    </>
  );
}
