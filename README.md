# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)


## to do :
### Known Issues
- Open with button not working on Windows
- Lag in trash page
### Basic Features 
- cleanup & trash page
- pinned files
### Additional Features
- Browse Archive Files

## Getting Started

### Prerequisites
- [Rust](https://www.rust-lang.org/)
- [Node.js](https://nodejs.org/)
- [Tauri CLI](https://tauri.app/v1/guides/getting-started/prerequisites)

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/rizalalfadlil/mochi-hako.git
   cd mochi-hako
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the application in development mode:
   ```bash
   npm run tauri dev
   ```
4. Build the production application:
   ```bash
   npm run tauri build
   ```

## Project Structure
- `src/`: Frontend source code (React + TypeScript)
- `src-tauri/`: Backend source code (Rust)
- `public/`: Static assets

