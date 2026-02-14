# 🍎 WinDock

macOS-style Dock bar for Windows/Linux, built with **Tauri 2 + Tailwind CSS + DaisyUI**.

![demo](https://img.shields.io/badge/Tauri-2.10-blue?logo=tauri) ![demo](https://img.shields.io/badge/DaisyUI-5.5-purple?logo=daisyui)

## ✨ Features

- **macOS magnification effect** — icons enlarge smoothly on hover
- **Drag-and-drop reorder** — rearrange your apps freely
- **10+ DaisyUI themes** — Dark, Dracula, Synthwave, Cyberpunk, and more
- **Transparent window** — floating dock with blur backdrop
- **Always on top** — stays above other windows
- **System tray** — runs in background
- **Tiny footprint** — ~14MB binary (vs 100+MB Electron)
- **Right-click menu** — edit, move, and remove apps
- **Add custom apps** — click "+" to add any .exe or shortcut

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) 18+
- [Rust](https://rustup.rs/) 1.77+
- System dependencies for Tauri (see [Tauri docs](https://tauri.app/start/prerequisites/))

### Development
```bash
npm install
npm run tauri dev
```

### Build
```bash
npm run tauri build
```

Output will be in `src-tauri/target/release/bundle/`.

## 🎨 Themes

Right-click the dock background → Settings → pick from DaisyUI themes:
- Dark, Night, Dracula, Synthwave, Cyberpunk
- Luxury, Coffee, Forest
- Light, Cupcake

## 📁 Structure

```
├── index.html          # Main UI
├── src/
│   ├── main.js         # Dock logic (magnification, drag, settings)
│   └── styles.css      # Tailwind + DaisyUI + dock animations
├── src-tauri/
│   ├── src/lib.rs      # Rust backend (config, app launch)
│   └── tauri.conf.json # Window config (transparent, always-on-top)
├── vite.config.js
└── package.json
```

## 📝 License

MIT
