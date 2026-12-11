import { Card, CardBody, Icon, ShapeContainer } from "../expressive";
import { useNavigation } from "../../api/navigation";
import { usePreferences } from "../../api/preferences";

export default function HomeCard() {
  const { standardFolders, navigateTo } = useNavigation();
  const { t } = usePreferences();

  const shortcuts = [
    { label: "Desktop", icon: "monitor", path: standardFolders?.desktop },
    { label: "Videos", icon: "video_library", path: standardFolders?.videos },
    { label: "Music", icon: "library_music", path: standardFolders?.music },
    { label: "Downloads", icon: "download", path: standardFolders?.downloads },
    { label: "Documents", icon: "picture_as_pdf", path: standardFolders?.documents },
    { label: "Pictures", icon: "image", path: standardFolders?.pictures },
  ].filter((item): item is { label: string; icon: string; path: string } => Boolean(item.path));

  if (shortcuts.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-4 *:grow">
      {shortcuts.map((item) => (
        <Card
          key={item.path}
          interactive
          variant="expressive"
          onClick={() => navigateTo(item.path)}
        >
          <CardBody>
            <div className="flex flex-col items-center justify-center">
              <ShapeContainer
                shape="squircle"
                size={48}
                bg="var(--md-sys-color-primary)"
                color="var(--md-sys-color-on-primary)"
              >
                <Icon name={item.icon} size={24} filled />
              </ShapeContainer>
              <p className="mt-4 text-center">{t(item.label)}</p>
            </div>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
