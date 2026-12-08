import { Button } from "../expressive";
import { useNavigation } from "../../api/navigation";

export default function NavigationArrow() {
  const { canGoBack, canGoForward, canGoUp, goBack, goForward, goUp, refresh } =
    useNavigation();

  return (
    <section className="flex items-center justify-between gap-2">
      <Button
        shape="icon"
        variant="tonal"
        size="sm"
        icon="arrow_back"
        disabled={!canGoBack}
        onClick={goBack}
      />
      <Button
        shape="icon"
        variant="tonal"
        size="sm"
        icon="arrow_forward"
        disabled={!canGoForward}
        onClick={goForward}
      />
      <Button
        shape="icon"
        variant="tonal"
        size="sm"
        icon="arrow_upward"
        disabled={!canGoUp}
        onClick={goUp}
      />
      <Button
        shape="icon"
        variant="outlined"
        size="sm"
        icon="refresh"
        onClick={refresh}
      />
    </section>
  );
}
