import { motion } from "motion/react";
import { Button, Icon, LinearProgress, ScrollArea, Tooltip } from "../expressive";
import { formatBytes } from "../../api/fs";
import type { FileItem, LargeFileScanBatch } from "../../api/fs";
import type { Translate } from "../../api/preferences";
import { getItemBorderRadius } from "./File";

type ScanState = "scanning" | "complete" | "cancelled" | "failed";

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

function fileTypeLabel(file: FileItem, t: Translate) {
  if (file.is_dir) return t("Folder");
  return t(`${file.type[0]?.toUpperCase() ?? ""}${file.type.slice(1)}`);
}

type LargeFilesPanelProps = {
  t: Translate;
  scanState: ScanState;
  scanWarnings: LargeFileScanBatch["warnings"];
  scannedDirectories: number;
  largeFiles: FileItem[];
  largeSelection: string[];
  busy: boolean;
  onToggleAll: () => void;
  onToggle: (id: string) => void;
  onRequestMove: () => void;
  onScan: () => void;
};

export default function LargeFilesPanel({
  t,
  scanState,
  scanWarnings,
  scannedDirectories,
  largeFiles,
  largeSelection,
  busy,
  onToggleAll,
  onToggle,
  onRequestMove,
  onScan,
}: LargeFilesPanelProps) {
  return (
    <motion.section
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
            <Button variant="text" onClick={onToggleAll}>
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
              disabled={!largeSelection.length || busy}
              onClick={onRequestMove}
            >
              {t("Move selected to Trash")} ({largeSelection.length})
            </Button>
            <Button
              icon={scanState === "scanning" ? "sync" : "refresh"}
              variant="outlined"
              shape="icon"
              disabled={scanState === "scanning" || busy}
              onClick={onScan}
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
                onClick={() => onToggle(file.path)}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  aria-label={t("Select {name}", { name: file.name })}
                  onClick={(event) => event.stopPropagation()}
                  onChange={() => onToggle(file.path)}
                />
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container)",
                  }}
                >
                  <Icon
                    name={FILE_ICONS[file.type] ?? "draft"}
                    size={20}
                    style={{ color: "var(--md-sys-color-primary)" }}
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
                        {formatBytes(file.size)} · {fileTypeLabel(file, t)}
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
          <span>{t("Results found before cancellation are still shown.")}</span>
        </div>
      ) : null}
    </motion.section>
  );
}
