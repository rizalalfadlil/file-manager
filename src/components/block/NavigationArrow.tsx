import { Button, Tooltip } from "../expressive";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";

export default function NavigationArrow() {
  const { canGoBack, canGoForward, canGoUp, goBack, goForward, goUp, refresh } =
    useNavigation();
  const { t } = usePreferences();

  return (
    <section className="flex items-center justify-between gap-2">
      <Tooltip content={t("Previous Folder (Alt + Left Arrow)")} placement="right">
        <Button
          shape="icon"
          variant="tonal"
          size="sm"
          icon="arrow_back"
          disabled={!canGoBack}
          onClick={goBack}
        />
      </Tooltip>
      <Tooltip content={t("Reopen Closed Folder (Alt + Right Arrow)")} placement="right">
        <Button
          shape="icon"
          variant="tonal"
          size="sm"
          icon="arrow_forward"
          disabled={!canGoForward}
          onClick={goForward}
        />
      </Tooltip>
      <Tooltip content={t("Parent Folder (Alt + Up Arrow)")}>
        <Button
          shape="icon"
          variant="tonal"
          size="sm"
          icon="arrow_upward"
          disabled={!canGoUp}
          onClick={goUp}
        />
      </Tooltip>
      <Tooltip content={t("Refresh (F5 or Ctrl + R)")}>
        <Button
          shape="icon"
          variant="outlined"
          size="sm"
          icon="refresh"
          onClick={refresh}
        />
      </Tooltip>
    </section>
  );
}
