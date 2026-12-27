# Mochi Hako (もち箱)

A modern, expressive desktop file manager built with **Tauri**, **React**, and **TypeScript**, designed around the **Material 3 Expressive** aesthetic.

> *Hako* (箱) means "box" or "container" in Japanese. **Mochi Hako** is part of the **Mochi** suite—built to blend seamlessly with dynamic, rounded, and expressive Linux desktop environments.

## ✨ Features

* **Material 3 Expressive UI:** Custom component library featuring rounded surfaces, shape morphing, floating toolbars, snackbars, and smooth expressive tokens.

* **Dynamic Theming:** Easily adapts to dynamic color palettes (such as `matugen` / `pywal` schemes) via CSS variables.

* **Fast & Lightweight Backend:** Powered by Rust & Tauri for responsive file system browsing and operations.

* **Everyday File Management:**

  * Sidebar with customizable **Bookmarks**, **Directory Tree**, and **Drives & Mounts**.

  * Interactive **Breadcrumbs**, **Back/Forward/Up** navigation, and real-time **Search**.

  * Grid & List views with drag-and-drop support.

  * **Trash** management integrated with system directories.

  * Core file operations: copy, cut, paste, rename, delete, and create new files/folders.

* **Built-in Component Showcase:** Includes a dedicated showcase view to preview and test the custom `expressive` UI components.

## 🗺️ Roadmap

### Known Issues

* **Open With:** The Open With action does not work correctly yet.

### Planned Features

* Browse and extract archive files.

* Register Mochi Hako as a default application for supported file types.

## 🛠️ Tech Stack

* **Frontend:** React, TypeScript, Vite, Vanilla CSS (Material 3 Expressive Design Tokens)

* **Backend:** Rust, Tauri

* **Platform Support:** Linux (primary focus), Windows

## 📁 Project Structure

```
mochi-hako/
├── src/
│   ├── api/            # Tauri bindings (fs, navigation, bookmarks, dragDrop, theme, preferences)
│   ├── components/
│   │   ├── block/      # App-specific blocks (Sidebar, Items, Drives, Trash, Search, Breadcrumb)
│   │   └── expressive/ # Custom Material 3 Expressive UI components (Button, Card, Menu, Dialog, etc.)
│   ├── styles/         # Design tokens (tokens.css) and expressive styles (expressive.css)
│   ├── App.tsx         # Main application entry
│   └── Showcase.tsx    # UI component showcase
└── src-tauri/
    └── src/
        ├── commands/   # Rust Tauri commands (browse, fs_ops)
        └── platform/   # OS-specific integrations (linux.rs, windows.rs)

```

## 🚀 Getting Started

### Prerequisites

Make sure you have the following installed:

* [Node.js](https://nodejs.org/) (v18+ recommended)

* [Rust & Cargo](https://www.rust-lang.org/tools/install)

* Tauri system dependencies for your OS (on Linux/Arch, ensure `webkit2gtk-4.1`, `base-devel`, `curl`, `wget`, `file`, `openssl`, `libappindicator-gtk3`, `librsvg`, etc. are installed).

### Development

1. **Clone the repository:**

   ```
   git clone https://github.com/rizalalfadlil/mochi-hako.git
   cd mochi-hako
   
   ```

2. **Install frontend dependencies:**

   ```
   npm install
   
   ```

3. **Run in development mode:**

   ```
   npm run tauri dev
   
   ```

### Build

To build the production binary/bundle:

```
npm run tauri build

```



## 🗺️ Companion App

* **Mochi Oto** *(planned)* — A companion media player sharing the same Material 3 Expressive design language.

## 📄 License

This project is open source. Feel free to customize and use it for your own desktop setup!