import { Card, CardBody, Icon, ShapeContainer } from "../expressive";
import { useNavigation } from "../../api/navigation";

export default function HomeCard() {
  const { standardFolders, navigateTo } = useNavigation();

  const shortcuts = [
    { label: "Downloads", icon: "download", path: standardFolders?.downloads },
    { label: "Documents", icon: "picture_as_pdf", path: standardFolders?.documents },
    { label: "Pictures", icon: "image", path: standardFolders?.pictures },
  ].filter((item): item is { label: string; icon: string; path: string } => Boolean(item.path));

  if (shortcuts.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-4 my-4">
      {shortcuts.map((item) => (
        <Card
          key={item.path}
          className="flex flex-col items-center justify-center"
          interactive
          variant="expressive"
          onClick={() => navigateTo(item.path)}
        >
          <CardBody>
            <ShapeContainer
              shape="squircle"
              size={48}
              bg="var(--md-sys-color-primary)"
              color="var(--md-sys-color-on-primary)"
            >
              <Icon name={item.icon} size={24} filled />
            </ShapeContainer>
            <p className="mt-4 text-center">{item.label}</p>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
