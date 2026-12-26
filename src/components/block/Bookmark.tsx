import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Icon, LinearProgress, ScrollArea, Tooltip } from "../expressive";
import { formatBytes, fsApi, ItemProperties } from "../../api/fs";
import { BookmarkEntry, useBookmarks } from "../../api/bookmarks";
import { usePreferences } from "../../api/preferences";
import { getItemBorderRadius } from "./File";
import "./Bookmark.css";

type BookmarkDetails = {
  properties?: ItemProperties;
  error?: string;
};

type BookmarkItemView = {
  entry: BookmarkEntry;
  details?: BookmarkDetails;
};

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

function fallbackName(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || path;
}

function typeLabel(properties: ItemProperties, t: (key: string) => string) {
  if (properties.is_dir) return t("Folder");
  const type = properties.type || "other";
  return t(`${type[0]?.toUpperCase() ?? ""}${type.slice(1)}`);
}

export default function Bookmark({
  onOpenItem,
}: {
  onOpenItem: (path: string, isDir: boolean) => void;
}) {
  const { entries, unbookmarkPaths, clearBookmarks } = useBookmarks();
  const { language, t } = usePreferences();
  const [detailsByPath, setDetailsByPath] = useState<
    Record<string, BookmarkDetails>
  >({});
  const [resolving, setResolving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const locale = language === "id" ? "id-ID" : "en-US";

  useEffect(() => {
    let cancelled = false;
    const paths = entries.map((entry) => entry.path);

    if (!paths.length) {
      setDetailsByPath({});
      setResolving(false);
      return;
    }

    const pathSet = new Set(paths);
    setDetailsByPath((current) => {
      const next = { ...current };
      for (const path of Object.keys(next)) {
        if (!pathSet.has(path)) delete next[path];
      }
      return next;
    });
    setResolving(true);

    Promise.all(
      paths.map(async (path) => {
        try {
          const properties = await fsApi.getItemProperties(path);
          return { path, details: { properties } };
        } catch (error) {
          return { path, details: { error: String(error) } };
        }
      }),
    )
      .then((results) => {
        if (cancelled) return;
        setDetailsByPath(
          Object.fromEntries(
            results.map((result) => [result.path, result.details]),
          ),
        );
        setResolving(false);
      })
      .catch(() => {
        if (!cancelled) setResolving(false);
      });

    return () => {
      cancelled = true;
    };
  }, [entries, refreshKey]);

  const items = useMemo<BookmarkItemView[]>(
    () =>
      entries.map((entry) => ({
        entry,
        details: detailsByPath[entry.path],
      })),
    [entries, detailsByPath],
  );

  const formatDate = (value: number | null | undefined) =>
    value ? new Date(value).toLocaleString(locale) : t("Date unavailable");

  const openItem = (item: BookmarkItemView) => {
    const properties = item.details?.properties;
    if (!properties) return;
    onOpenItem(item.entry.path, properties.is_dir);
  };

  return (
    <ScrollArea
      maxHeight="100%"
      className="bookmark-page-scroll h-full min-h-0"
    >
      <header className="bookmark-page__header">
        <div className="min-w-0">
          <h1 className="md-headline-small">{t("Bookmarks")}</h1>
          <p className="md-body-medium opacity-70">
            {t("Review and open your bookmarked files and folders.")}
          </p>
        </div>
      </header>

      {resolving && (
        <div className="bookmark-page__progress">
          <LinearProgress />
        </div>
      )}

      {entries.length > 0 && (
        <div className="bookmark-page__actions">
          <span className="md-body-small opacity-70">
            {t("{count} bookmarks", { count: entries.length })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              icon="refresh"
              variant="tonal"
              size="sm"
              disabled={resolving}
              onClick={() => setRefreshKey((key) => key + 1)}
            >
              {t("Refresh")}
            </Button>
            <Button
              icon="bookmark_remove"
              variant="text"
              size="sm"
              onClick={clearBookmarks}
            >
              {t("Clear all")}
            </Button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="bookmark-page__empty">
          <Icon name="bookmark_add" size={36} />
          <strong>{t("No bookmarks yet")}</strong>
          <span>{t("Items you bookmark will appear here.")}</span>
        </div>
      ) : (
        <div className="bookmark-page__list" role="list">
          <AnimatePresence initial={false}>
            {items.map((item, index) => {
              const properties = item.details?.properties;
              const missing = Boolean(item.details?.error);
              const name = properties?.name ?? fallbackName(item.entry.path);
              const sizeText = properties
                ? properties.is_dir
                  ? t("{count} items", {
                      count: properties.item_count ?? 0,
                    })
                  : formatBytes(properties.size)
                : "-";
              const statusText = properties
                ? typeLabel(properties, t)
                : missing
                  ? t("Unavailable")
                  : t("Loading...");
              const iconName = properties
                ? (FILE_ICONS[
                    properties.is_dir ? "folder" : properties.type || "other"
                  ] ?? "draft")
                : missing
                  ? "error"
                  : "bookmark";

              return (
                <motion.article
                  key={item.entry.path}
                  role="listitem"
                  className={`md-file-item bookmark-row flex w-full min-h-11 items-center gap-3 px-4 py-2${missing ? " is-missing" : ""}`}
                  style={{
                    borderRadius: getItemBorderRadius(
                      "list",
                      index,
                      items.length,
                      1,
                    ),
                  }}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{
                    duration: 0.16,
                    delay: Math.min(index * 0.025, 0.2),
                  }}
                  onClick={() => openItem(item)}
                >
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: missing
                        ? "color-mix(in srgb, var(--md-sys-color-error) 14%, var(--md-sys-color-surface-container))"
                        : "var(--md-sys-color-surface-container)",
                    }}
                  >
                    <Icon
                      name={iconName}
                      size={20}
                      style={{
                        color: missing
                          ? "var(--md-sys-color-error)"
                          : "var(--md-sys-color-primary)",
                      }}
                    />
                  </span>
                  <Tooltip
                    className="min-w-0 flex-1"
                    placement="top"
                    content={name}
                    supportingText={
                      <span className="flex flex-col gap-1">
                        <span className="break-all">{item.entry.path}</span>
                        <span>
                          {properties
                            ? `${sizeText} · ${statusText} · ${t("Modified")}: ${formatDate(properties.modified)}`
                            : statusText}
                        </span>
                        <span>
                          {t("Added")}: {formatDate(item.entry.addedAt)}
                        </span>
                      </span>
                    }
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {name}
                    </span>
                  </Tooltip>
                  <div
                    className="ml-auto flex shrink-0 items-center gap-1"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Button
                      icon={properties?.is_dir ? "folder_open" : "open_in_new"}
                      variant="tonal"
                      size="sm"
                      disabled={!properties}
                      onClick={() => openItem(item)}
                    >
                      {t("Open")}
                    </Button>
                    <Button
                      icon="bookmark_remove"
                      variant="text"
                      size="sm"
                      onClick={() => unbookmarkPaths([item.entry.path])}
                    >
                      {t("Remove")}
                    </Button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </ScrollArea>
  );
}
