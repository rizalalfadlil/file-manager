import React, { useState } from "react";
import { Button } from "./components/expressive";
import Showcase from "./Showcase";
import "./App.css";
import Sidebar from "./components/block/Sidebar";
import Items from "./components/block/Items";

export default function App() {
  const [showExample, setShowExample] = useState(false);
  return (
    <div>
      <p>hello wordl</p>
      <Button onClick={() => setShowExample(!showExample)}>example</Button>
      {showExample ? (
        <Showcase />
      ) : (
        <div className="background h-full min-h-dvh select-none flex flex-col">
          <div className="flex gap-4 h-full grow items-stretch">
            <Sidebar />
            <div className="section grow">
              <header className="flex items-center justify-start gap-4">
                <Button
                  icon="Search"
                  size="lg"
                  align="start"
                  variant="tonal"
                  className="grow"
                >
                  search this folder
                </Button>
                <Button icon="terminal" size="lg" align="start">
                  terminal
                </Button>
              </header>
              <main
                className="section grow"
                style={{ backgroundColor: "var(--md-sys-color-background)" }}
              >
                <Items />
              </main>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
