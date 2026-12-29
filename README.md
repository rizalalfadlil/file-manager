<p align="center">
  <img src="./icon.png" width="128" alt="Mochi Hako app icon" />
</p>

# Mochi Hako (もち箱)

<p align="center">
  <a href="https://github.com/rizalalfadlil/mochi-hako/releases/tag/v0.9.0">
    <img src="https://img.shields.io/badge/Download-v0.9.0-6750A4?style=for-the-badge" alt="Download Mochi Hako v0.9.0" />
  </a>
</p>

A modern, expressive desktop file manager built with **Tauri**, **React**, and **TypeScript**, designed around the **Material 3 Expressive** aesthetic.

> *Hako* (箱) means "box" or "container" in Japanese. **Mochi Hako** is part of the **Mochi** suite—built to blend seamlessly with dynamic, rounded, and expressive Linux desktop environments.

## 📸 Screenshots

<p align="center">
  <img src="./screenshots/home.png" width="48%" alt="Mochi Hako home view" />
  <img src="./screenshots/image.png" width="48%" alt="Image preview" />
  <img src="./screenshots/theme.png" width="48%" alt="Theming options" />
  <img src="./screenshots/linux.png" width="48%" alt="Mochi Hako on Linux" />
  <img src="./screenshots/icons.png" width="48%" alt="App icons" />
  <img src="./screenshots/screenshot-2026-12-27_14.35.36.png" width="48%" alt="Mochi Hako screenshot" />
  <img src="./screenshots/screenshot-2026-12-27_14.36.15.png" width="48%" alt="Mochi Hako screenshot" />
</p>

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

  * Set a selected image as your desktop wallpaper, lock screen, or both from the context menu or selection toolbar.

  * Browse USB-connected Android phones that expose MTP.

* **Built-in Component Showcase:** Includes a dedicated showcase view to preview and test the custom `expressive` UI components.

## 🗺️ Roadmap

### Known Issues

*  Dragging outside the app didn't work

### Planned Features

* Browse and extract archive files.

* Register Mochi Hako as a default application for supported file types.

## 🛠️ Tech Stack

* **Frontend:** React, TypeScript, Vite, Vanilla CSS (Material 3 Expressive Design Tokens)

* **Backend:** Rust, Tauri

* **Platform Support:** Linux (primary focus), Windows

### USB phones

Unlock the Android phone and select **File transfer (MTP)** in its USB settings. On Windows, confirm that it appears in File Explorer or Device Manager under **Portable Devices**; if not, update or reinstall its MTP driver. On Linux, the system must allow USB access through its udev rules. If the desktop exposes the phone through GVFS, Mochi Hako uses that mount; otherwise, close apps that already hold an exclusive MTP connection. iPhone/PTP browsing is not supported.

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
