import { useState } from "react";
import { useNavigation } from "../../api/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Button,
  Card,
  CardBody,
  ShapeContainer,
  Icon,
  CircularProgress,
  LinearProgress,
  Dialog,
  ScrollArea,
} from "../expressive";
import { formatBytes, type DriveInfo } from "../../api/fs";
import { usePreferences } from "../../api/preferences";

export default function Drives({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { t } = usePreferences();
  const { drives, activeDrive } = useNavigation();

  const primaryDrive = activeDrive ?? drives[0];
  const secondaryDrives = drives
    .filter((drive) => drive.mount_point !== primaryDrive?.mount_point)
    .slice(0, 2);

  const [openDialog, setOpenDialog] = useState(false);

  const driveIcon = (drive: DriveInfo) =>
    drive.is_removable ? "usb" : "hard_disk";

  return (
    <>
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="md-label-large uppercase">{t("Storages")}</p>
          <Button
            onClick={() => setOpenDialog(true)}
            icon="zoom_out_map"
            shape="icon"
            variant="text"
            size="xs"
          />
        </div>
        <div className="space-y-2 [@media(max-height:800px)]:hidden">
          <AnimatePresence initial={false}>
            {primaryDrive && (
              <motion.div
                key={primaryDrive.mount_point}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <Card
                  variant="outlined"
                  interactive
                  onClick={() => onNavigate(primaryDrive.mount_point)}
                >
                  <CardBody>
                    <div className="flex items-center gap-4">
                      <ShapeContainer
                        shape="squircle"
                        size={48}
                        bg="var(--md-sys-color-primary)"
                        color="var(--md-sys-color-on-primary)"
                      >
                        <Icon name={driveIcon(primaryDrive)} size={24} filled />
                      </ShapeContainer>
                      <div className="min-w-0">
                        <h3 className="md-title-large truncate">
                          {primaryDrive.name === primaryDrive.mount_point
                            ? primaryDrive.mount_point
                            : `${primaryDrive.name} (${primaryDrive.mount_point.replace(/[\\/]+$/, "")})`}
                        </h3>
                      </div>
                    </div>
                    {primaryDrive.total_space > 0 && (
                      <div className="mt-4 flex flex-col gap-1">
                        {(() => {
                          const pct = Math.round(
                            (primaryDrive.used_space /
                              primaryDrive.total_space) *
                              100,
                          );
                          return (
                            <>
                              <LinearProgress value={pct} />
                              <p className="text-xs">
                                {formatBytes(primaryDrive.used_space)} /{" "}
                                {formatBytes(primaryDrive.total_space)}{" "}
                                {t("Used")} ({pct}%)
                              </p>
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </CardBody>
                </Card>
              </motion.div>
            )}
            {secondaryDrives.map((drive) => {
              const pct =
                drive.total_space > 0
                  ? Math.round((drive.used_space / drive.total_space) * 100)
                  : 0;
              const label =
                drive.name === drive.mount_point
                  ? drive.mount_point
                  : `${drive.name} (${drive.mount_point.replace(/[\\/]+$/, "")})`;
              return (
                <motion.div
                  key={drive.mount_point}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <Button
                    icon={driveIcon(drive)}
                    variant="outlined"
                    className="w-full"
                    onClick={() => onNavigate(drive.mount_point)}
                    trailingProp={
                      drive.total_space > 0 ? (
                        <CircularProgress size={24} value={pct} />
                      ) : undefined
                    }
                  >
                    {label}
                  </Button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        {primaryDrive &&
          (() => {
            const pct =
              primaryDrive.total_space > 0
                ? Math.round(
                    (primaryDrive.used_space / primaryDrive.total_space) * 100,
                  )
                : 0;
            return (
              <div className="hidden [@media(max-height:800px)]:block">
                <Button
                  icon={driveIcon(primaryDrive)}
                  variant="tonal"
                  className="w-full"
                  onClick={() => setOpenDialog(true )}
                  trailingProp={
                    primaryDrive.total_space > 0 ? (
                      <CircularProgress size={24} value={pct} />
                    ) : undefined
                  }
                >
                  {primaryDrive.name}
                </Button>
              </div>
            );
          })()}
      </section>
      <Dialog
        title={t("View All Drives")}
        maxWidth={800}
        open={openDialog}
        onClose={() => setOpenDialog(false)}
      >
        <ScrollArea maxHeight="min(420px, 60dvh)">
          <div className="flex gap-2 flex-wrap *:flex-grow">
            {drives.map((drive) => {
              const pct =
                drive.total_space > 0
                  ? Math.round((drive.used_space / drive.total_space) * 100)
                  : 0;
              const label =
                drive.name === drive.mount_point
                  ? drive.mount_point
                  : `${drive.name} (${drive.mount_point.replace(/[\\/]+$/, "")})`;
              return (
                <motion.div
                  key={drive.mount_point}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <Card
                    variant="outlined"
                    interactive
                    onClick={() => {
                      (onNavigate(drive.mount_point), setOpenDialog(false));
                    }}
                  >
                    <CardBody className="flex flex-col gap-2">
                      <Icon name={driveIcon(drive)} size={32} className="m-2" />
                      <p>{label}</p>
                      {drive.total_space > 0 && (
                        <div className="flex flex-col gap-2">
                          <LinearProgress value={pct} />
                          <p className="text-xs">
                            {formatBytes(drive.used_space)} /{" "}
                            {formatBytes(drive.total_space)} {t("Used")} ({pct}%)
                          </p>
                        </div>
                      )}
                    </CardBody>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </ScrollArea>
      </Dialog>
    </>
  );
}
