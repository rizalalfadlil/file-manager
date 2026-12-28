import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Button,
  Dialog,
  DialogOriginRect,
  Icon,
  LinearProgress,
  ScrollArea,
} from "../expressive";
import { fsApi, OpenWithApp } from "../../api/fs";
import { usePreferences } from "../../api/preferences";

export interface OpenWithTarget {
  name: string;
  path: string;
  isDir: boolean;
}

interface OpenWithDialogProps {
  open: boolean;
  target: OpenWithTarget | null;
  originRect?: DialogOriginRect | null;
  onClose: () => void;
  onError?: (error: unknown) => void;
}

export default function OpenWithDialog({
  open,
  target,
  originRect,
  onClose,
  onError,
}: OpenWithDialogProps) {
  const { t } = usePreferences();
  const [appList, setAppList] = useState<{
    path: string;
    apps: OpenWithApp[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const onErrorRef = useRef(onError);
  const targetPath = target?.path;
  const apps = appList && appList.path === targetPath ? appList.apps : [];

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (!open || !targetPath) return;
    let cancelled = false;
    setLoading(true);

    fsApi
      .listOpenWithApps(targetPath)
      .then((res) => {
        if (!cancelled) setAppList({ path: targetPath, apps: res });
      })
      .catch((err) => {
        if (!cancelled) onErrorRef.current?.(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, targetPath]);

  const handleLaunch = (app: OpenWithApp) => {
    if (!target) return;
    fsApi
      .openWithApp(target.path, app.command)
      .then(() => onClose())
      .catch((err) => onError?.(err));
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      originRect={originRect}
      icon="open_with"
      title={t("Open with")}
      description={
        target
          ? t('Choose an application to open "{name}"', { name: target.name })
          : undefined
      }
      maxWidth={440}
      actions={
        <Button variant="text" onClick={onClose}>
          {t("Cancel")}
        </Button>
      }
    >
      {loading && (
        <div className="flex flex-col gap-3 py-4">
          <LinearProgress />
          <p className="md-body-small text-center opacity-70">
            {t("Loading supported applications...")}
          </p>
        </div>
      )}
      {apps.length > 0 ? (
        <ScrollArea maxHeight={300}>
          <div className="flex flex-col gap-1 pr-2 ">
            {apps.map((app) => (
              <button
                key={app.id}
                type="button"
                className="hover:bg-(--md-sys-color-surface)! md-file-item flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                onClick={() => handleLaunch(app)}
              >
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container)",
                  }}
                >
                  {app.icon ? (
                    <img
                      src={app.icon}
                      alt=""
                      className="h-6 w-6 object-contain"
                      draggable={false}
                    />
                  ) : (
                    <Icon
                      name={
                        app.command === "wt" ||
                        app.command === "powershell" ||
                        app.command === "cmd" ||
                        app.command === "terminal"
                          ? "terminal"
                          : app.command === "explorer"
                            ? "folder_open"
                            : "apps"
                      }
                      size={22}
                      style={{ color: "var(--md-sys-color-primary)" }}
                    />
                  )}
                </span>

                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {app.name}
                </span>

                {app.is_default && (
                  <Badge tone="primary">{t("Default")}</Badge>
                )}
              </button>
            ))}
          </div>
        </ScrollArea>
      ) : !loading ? (
        <p className="md-body-medium py-4 text-center opacity-70">
          {t("No supported applications found")}
        </p>
      ) : null}
    </Dialog>
  );
}
