// ============================================================
//  WinDock — Tauri + DaisyUI macOS-style dock
// ============================================================

const { invoke } = window.__TAURI__?.core ?? {};
// We'll detect Tauri at runtime; fall back to stubs for browser dev

const dockEl = document.getElementById("dock");
const contextMenu = document.getElementById("contextMenu");
const settingsModal = document.getElementById("settingsModal");
const editModal = document.getElementById("editModal");

let apps = [];
let config = { position: "bottom", iconSize: "medium", theme: "dark" };
let contextTarget = null;

// ---- Default apps (Windows shortcuts) ----
const defaultApps = [
  { name: "Explorer",   path: "C:\\Windows\\explorer.exe",                              icon: null },
  { name: "Edge",       path: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", icon: null },
  { name: "Notepad",    path: "C:\\Windows\\notepad.exe",                               icon: null },
  { name: "Calculator", path: "C:\\Windows\\System32\\calc.exe",                        icon: null },
  { name: "Terminal",   path: "C:\\Windows\\System32\\cmd.exe",                         icon: null },
];

// ---- SVG icon fallback ----
function makeLetterIcon(name) {
  const letter = name.charAt(0).toUpperCase();
  const hue = (name.length * 47 + name.charCodeAt(0) * 13) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <rect width="48" height="48" rx="10" fill="hsl(${hue},60%,55%)"/>
    <text x="24" y="32" text-anchor="middle" fill="white" font-family="Segoe UI,sans-serif" font-size="24" font-weight="bold">${letter}</text>
  </svg>`;
  return "data:image/svg+xml;base64," + btoa(svg);
}

// ---- Storage (Tauri fs or localStorage) ----
async function loadConfig() {
  try {
    if (invoke) {
      const raw = await invoke("load_config");
      return JSON.parse(raw);
    }
  } catch { /* ignore */ }
  try {
    const raw = localStorage.getItem("windock-config");
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

async function saveConfig(data) {
  try {
    if (invoke) {
      await invoke("save_config", { data: JSON.stringify(data) });
    }
  } catch { /* ignore */ }
  localStorage.setItem("windock-config", JSON.stringify(data));
}

// ---- Init ----
async function init() {
  const saved = await loadConfig();
  config = {
    position: saved.position || "bottom",
    iconSize: saved.iconSize || "medium",
    theme: saved.theme || "dark",
  };
  apps = saved.apps?.length ? saved.apps : defaultApps;

  // Try to load icons from Tauri
  if (invoke) {
    for (const app of apps) {
      if (!app.icon && app.path) {
        try {
          app.icon = await invoke("get_file_icon", { path: app.path });
        } catch { /* use fallback */ }
      }
    }
  }

  applyTheme(config.theme);
  renderDock();
  setupEvents();
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

// ---- Render ----
function renderDock() {
  dockEl.innerHTML = "";

  apps.forEach((app, i) => {
    if (app.type === "separator") {
      dockEl.insertAdjacentHTML("beforeend", '<div class="dock-sep"></div>');
      return;
    }

    const el = document.createElement("div");
    el.className = "dock-item";
    el.dataset.index = i;
    el.draggable = true;

    const icon = app.icon || makeLetterIcon(app.name);

    el.innerHTML = `
      <div class="dock-tooltip">${app.name}</div>
      <div class="icon-wrap">
        <img src="${icon}" alt="${app.name}" draggable="false" />
      </div>
      <div class="dot"></div>
    `;

    el.addEventListener("click", () => launchApp(app, el));
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); showContext(e, i); });
    el.addEventListener("dragstart", (e) => onDragStart(e, i));
    el.addEventListener("dragover", (e) => e.preventDefault());
    el.addEventListener("drop", (e) => onDrop(e, i));
    el.addEventListener("dragend", onDragEnd);

    dockEl.appendChild(el);
  });

  // Separator + Add button
  if (apps.length) dockEl.insertAdjacentHTML("beforeend", '<div class="dock-sep"></div>');

  const addBtn = document.createElement("div");
  addBtn.className = "dock-add";
  addBtn.innerHTML = `<div class="icon-wrap"><span class="plus">+</span></div>`;
  addBtn.addEventListener("click", addApp);
  dockEl.appendChild(addBtn);
}

// ---- Magnification ----
function setupEvents() {
  dockEl.addEventListener("mousemove", (e) => {
    dockEl.querySelectorAll(".dock-item").forEach((item) => {
      const rect = item.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const d = Math.abs(e.clientX - cx);
      item.classList.toggle("neighbor-1", d >= 30 && d < 70);
      item.classList.toggle("neighbor-2", d >= 70 && d < 110);
    });
  });

  dockEl.addEventListener("mouseleave", () => {
    dockEl.querySelectorAll(".dock-item").forEach((el) => {
      el.classList.remove("neighbor-1", "neighbor-2");
    });
  });

  // Close context menu on outside click
  document.addEventListener("click", (e) => {
    if (!contextMenu.contains(e.target)) contextMenu.classList.add("hidden");
  });

  // Dock background right-click → settings
  dockEl.addEventListener("contextmenu", (e) => {
    if (e.target === dockEl || e.target.classList.contains("dock-sep")) {
      e.preventDefault();
      openSettings();
    }
  });

  // Context menu actions
  document.getElementById("ctx-edit").addEventListener("click", () => editApp(contextTarget));
  document.getElementById("ctx-remove").addEventListener("click", () => removeApp(contextTarget));
  document.getElementById("ctx-move-left").addEventListener("click", () => moveApp(contextTarget, -1));
  document.getElementById("ctx-move-right").addEventListener("click", () => moveApp(contextTarget, 1));

  // Settings save
  document.getElementById("settingsSave").addEventListener("click", (e) => {
    e.preventDefault();
    config.position = document.getElementById("settingPosition").value;
    config.iconSize = document.getElementById("settingSize").value;
    config.theme = document.getElementById("settingTheme").value;
    applyTheme(config.theme);
    persist();
    renderDock();
    settingsModal.close();
  });

  // Edit save
  document.getElementById("editSave").addEventListener("click", (e) => {
    e.preventDefault();
    if (contextTarget !== null && contextTarget >= 0) {
      apps[contextTarget].name = document.getElementById("editName").value || apps[contextTarget].name;
      persist();
      renderDock();
    }
    editModal.close();
  });
}

// ---- Actions ----
async function launchApp(app, el) {
  el.classList.add("bouncing");
  setTimeout(() => el.classList.remove("bouncing"), 500);

  if (invoke) {
    try {
      await invoke("launch_app", { path: app.path });
    } catch (err) {
      console.error("launch failed:", err);
    }
  } else {
    console.log("Would launch:", app.path);
  }
}

async function addApp() {
  if (invoke) {
    try {
      const result = await invoke("pick_file");
      if (result) {
        const parsed = JSON.parse(result);
        let icon = null;
        try { icon = await invoke("get_file_icon", { path: parsed.path }); } catch {}
        apps.push({ name: parsed.name, path: parsed.path, icon });
        persist();
        renderDock();
      }
    } catch { /* cancelled */ }
  } else {
    const name = prompt("App name:");
    if (name) {
      apps.push({ name, path: "", icon: null });
      persist();
      renderDock();
    }
  }
}

function removeApp(index) {
  contextMenu.classList.add("hidden");
  if (index !== null && index >= 0 && index < apps.length) {
    apps.splice(index, 1);
    persist();
    renderDock();
  }
}

function moveApp(index, dir) {
  contextMenu.classList.add("hidden");
  const ni = index + dir;
  if (ni >= 0 && ni < apps.length) {
    [apps[index], apps[ni]] = [apps[ni], apps[index]];
    persist();
    renderDock();
  }
}

function editApp(index) {
  contextMenu.classList.add("hidden");
  if (index !== null && index >= 0 && index < apps.length) {
    document.getElementById("editName").value = apps[index].name;
    editModal.showModal();
  }
}

function showContext(e, index) {
  contextTarget = index;
  contextMenu.style.left = e.clientX + "px";
  contextMenu.style.top = (e.clientY - 160) + "px";
  contextMenu.classList.remove("hidden");
}

function openSettings() {
  contextMenu.classList.add("hidden");
  document.getElementById("settingPosition").value = config.position;
  document.getElementById("settingSize").value = config.iconSize || "medium";
  document.getElementById("settingTheme").value = config.theme || "dark";
  settingsModal.showModal();
}

function persist() {
  saveConfig({ ...config, apps });
}

// ---- Drag & Drop ----
let dragIdx = null;
function onDragStart(e, i) {
  dragIdx = i;
  e.target.closest(".dock-item").classList.add("dragging");
  e.dataTransfer.effectAllowed = "move";
}
function onDrop(e, i) {
  e.preventDefault();
  if (dragIdx !== null && dragIdx !== i) {
    const item = apps.splice(dragIdx, 1)[0];
    apps.splice(i, 0, item);
    persist();
    renderDock();
  }
}
function onDragEnd() {
  dragIdx = null;
  document.querySelectorAll(".dock-item").forEach((el) => el.classList.remove("dragging"));
}

// ---- Go ----
init();
