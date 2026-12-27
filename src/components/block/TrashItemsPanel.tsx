import { motion } from "motion/react";
import { Button, Icon, LinearProgress, Tooltip } from "../expressive";
import { formatBytes } from "../../api/fs";
import type { TrashItem } from "../../api/fs";
import type { Translate } from "../../api/preferences";
import { getItemBorderRadius } from "./File";

type TrashItemsPanelProps = {
  t: Translate;
  locale: string;
  trashItems: TrashItem[];
  trashSelection: string[];
  trashLoading: boolean;
  trashError: string | null;
  busy: boolean;
  onToggleAll: () => void;
  onToggle: (id: string) => void;
  onRefresh: () => void;
  onRestore: () => void;
  onRequestPermanentDelete: () => void;
  onRequestEmpty: () => void;
};

export default function TrashItemsPanel({
  t,
  locale,
  trashItems,
  trashSelection,
  trashLoading,
  trashError,
  busy,
  onToggleAll,
  onToggle,
  onRefresh,
  onRestore,
  onRequestPermanentDelete,
  onRequestEmpty,
}: TrashItemsPanelProps) {
  return (
    <motion.section
      className="trash-page__panel flex min-h-0 flex-col gap-4"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
    >
      <div className="lg:flex items-center justify-between gap-2 space-y-2">
        <div className="flex items-center gap-2">
          <Button
            variant="text"
            size="xs"
            disabled={!trashItems.length || trashLoading || !!trashError}
            onClick={onToggleAll}
          >
            {trashSelection.length === trashItems.length
              ? t("Deselect all")
              : t("Select all")}
          </Button>
          <Button
            icon="refresh"
            shape="icon"
            variant="text"
            aria-label={t("Refresh Trash")}
            disabled={trashLoading || !!trashError || busy}
            onClick={onRefresh}
          />
        </div>
        <div className="grid lg:flex items-center gap-2">
          
          <Button
            icon="restore"
            variant="tonal"
            disabled={!trashSelection.length || !!trashError || busy}
            onClick={onRestore}
          >
            {t("Restore selected")}
          </Button>
          <Button
            icon="delete_forever"
            variant="outlined"
            disabled={!trashSelection.length || !!trashError || busy}
            onClick={onRequestPermanentDelete}
          >
            {t("Delete permanently")}
          </Button>
          <Button
            icon="delete_sweep"
            variant="filled"
            disabled={!trashItems.length || !!trashError || busy}
            onClick={onRequestEmpty}
          >
            {t("Empty Trash")}
          </Button>
        </div>
      </div>
      <span className="md-body-small ms-4 opacity-70">
        {t("{count} items in Trash", { count: trashItems.length })}
      </span>
      {trashLoading && <LinearProgress variant="wavy" />}
      {trashError ? (
        <div className="trash-page__empty">
          <Icon name="error" size={36} />
          <strong>{trashError}</strong>
          <Button variant="tonal" onClick={onRefresh}>
            {t("Try again")}
          </Button>
        </div>
      ) : trashItems.length > 0 ? (
        <div className="trash-page__list" role="list">
          {trashItems.map((item, index) => {
            const selected = trashSelection.includes(item.id);
            const deletedDate =
              item.time_deleted > 0
                ? new Date(item.time_deleted * 1000).toLocaleString(locale)
                : t("Date unavailable");
            const sizeText =
              item.size_bytes !== null
                ? formatBytes(item.size_bytes)
                : t("{count} items", { count: item.entry_count ?? 0 });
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
                onClick={() => onToggle(item.id)}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  aria-label={t("Select {name}", { name: item.name })}
                  onClick={(event) => event.stopPropagation()}
                  onChange={() => onToggle(item.id)}
                />
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container)",
                  }}
                >
                  <Icon
                    name="delete"
                    size={20}
                    style={{ color: "var(--md-sys-color-primary)" }}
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
  );
}
