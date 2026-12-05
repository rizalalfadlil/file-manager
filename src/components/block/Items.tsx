import React from "react";
import { Chip, Icon } from "../expressive";

export default function Items() {
  const paths = ["C:", "path", "to", "folder"];
  return (
    <div className="flex flex-col gap-4">
      <nav className="flex gap-2 items-center">
        {paths.map((p, i) => (
          <span className="flex items-center gap-2">
            <Chip icon="folder" label={p} /> <Icon name="chevron_right" />
          </span>
        ))}
      </nav>
      <h3 className="md-title-large">Folder Name</h3>
      <hr style={{ borderColor:"var(--md-sys-color-surface-container-high)"}}/>
    </div>
  );
}
