import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  Button,
  ButtonGroup,
  Dialog,
  ProgressSnackbar,
  ScrollArea,
  Snackbar,
} from "../expressive";
import { fsApi } from "../../api/fs";
import type {
  FileItem,
  LargeFileScanBatch,
  StandardFolders,
  TrashItem,
} from "../../api/fs";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";
import "./Trash.css";
import LargeFilesPanel from "./LargeFilesPanel";
import TrashItemsPanel from "./TrashItemsPanel";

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
            <LargeFilesPanel
              key="large-files"
              t={t}
              scanState={scanState}
              scanWarnings={scanWarnings}
              scannedDirectories={scannedDirectories}
              largeFiles={largeFiles}
              largeSelection={largeSelection}
              busy={Boolean(busyMessage)}
              onToggleAll={toggleAllLargeFiles}
              onToggle={(id) =>
                toggleSelection(largeSelection, setLargeSelection, id)
              }
              onRequestMove={() => setConfirmation("move")}
              onScan={() => void runLargeFileScan()}
            />
          ) : (
            <TrashItemsPanel
              key="trash-items"
              t={t}
              locale={locale}
              trashItems={trashItems}
              trashSelection={trashSelection}
              trashLoading={trashLoading}
              trashError={trashError}
              busy={Boolean(busyMessage)}
              onToggleAll={toggleAllTrashItems}
              onToggle={(id) =>
                toggleSelection(trashSelection, setTrashSelection, id)
              }
              onRefresh={() => void refreshTrash()}
              onRestore={() => void restoreSelected()}
              onRequestPermanentDelete={() => setConfirmation("permanent")}
              onRequestEmpty={() => setConfirmation("empty")}
            />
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
