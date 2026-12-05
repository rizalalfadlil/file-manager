import React, { useState } from "react";
import {
  Button,
  Card,
  CardBody,
  ShapeContainer,
  Icon,
  LinearProgress,
  ButtonGroup,
  SplitButton,
} from "../expressive";

export default function Sidebar() {
  const [expandTree, setExpandTree] = useState(false);

  return (
    <aside className="section max-w-2xs ">
      <section className="flex items-center justify-between gap-2">
        <Button shape="icon" variant="tonal" size="sm" icon="arrow_back" />
        <Button shape="icon" variant="tonal" size="sm" icon="arrow_forward" />
        <Button shape="icon" variant="tonal" size="sm" icon="arrow_upward" />
        <Button shape="icon" variant="outlined" size="sm" icon="refresh" />
      </section>
      <Button icon="add" shape="square" size="lg">
        New File
      </Button>
      {!expandTree && (
        <section className="flex flex-col">
          <p className="text-lg uppercase">Shortcut</p>
          <Button align="start" icon="home" variant="text" size="lg">
            Home
          </Button>
          <Button align="start" icon="history" variant="text" size="lg">
            Recent
          </Button>
          <Button
            align="start"
            color="error"
            icon="delete"
            variant="text"
            size="lg"
          >
            Trash
          </Button>
        </section>
      )}
      <section className="grow text-start w-full">
        <span className="flex items-center gap-2">
          <p className="text-lg  uppercase grow">Directories</p>
          <Button
            icon={expandTree ? "unfold_less" : "unfold_more"}
            shape="icon"
            variant="text"
            onClick={() => setExpandTree(!expandTree)}
          />
        </span>
        directory tree {expandTree ? "expanded" : ""}
      </section>
      <section className="space-y-2">
        <p className="text-lg  uppercase">Storages</p>
        <Card variant="outlined" interactive>
          <CardBody>
            <div className="flex items-center gap-4">
              <ShapeContainer
                shape="squircle"
                size={48}
                bg="var(--md-sys-color-primary)"
                color="var(--md-sys-color-on-primary)"
              >
                <Icon name="folder" size={24} filled />
              </ShapeContainer>
              <h3 className="md-title-large">SSD C:</h3>
            </div>
            <div className="mt-4 flex flex-col gap-1">
              <LinearProgress value={(56 / 1000) * 100} />

              <p className="text-xs">
                56 GB / 1 TB Used ({(56 / 1000).toFixed(0)}%)
              </p>
            </div>
          </CardBody>
        </Card>
      </section>
    </aside>
  );
}
