"use strict";

const { app, BrowserWindow, Menu, ipcMain, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const CONFIG_FILE = path.join(app.getPath("userData"), "config.json");
let mainWindow = null;

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch (_) {
    return {};
  }
}

function writeConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}

function normalizeUrl(raw) {
  let u = String(raw || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  return u.replace(/\/+$/, "");
}

function openSetup() {
  if (!mainWindow) return;
  mainWindow.loadFile(path.join(__dirname, "setup.html"));
}

function loadServer(url) {
  if (!mainWindow) return;
  mainWindow.loadURL(url);
}

function buildMenu() {
  const template = [
    {
      label: "AutoCaja",
      submenu: [
        { label: "Recargar", accelerator: "CmdOrCtrl+R", click: () => mainWindow?.reload() },
        { label: "Cambiar URL del servidor", click: () => openSetup() },
        { type: "separator" },
        { label: "Salir", accelerator: "Alt+F4", role: "quit" }
      ]
    },
    {
      label: "Edición",
      submenu: [
        { label: "Copiar", role: "copy" },
        { label: "Pegar", role: "paste" },
        { label: "Seleccionar todo", role: "selectAll" }
      ]
    },
    {
      label: "Ver",
      submenu: [
        { label: "Pantalla completa", accelerator: "F11", role: "togglefullscreen" },
        { label: "Zoom +", role: "zoomIn" },
        { label: "Zoom -", role: "zoomOut" },
        { label: "Zoom normal", role: "resetZoom" }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: "AutoCaja — Gestión Automotor",
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("did-fail-load", (_e, code, _desc, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      openSetup();
    }
  });

  const cfg = readConfig();
  if (cfg.serverUrl) {
    loadServer(cfg.serverUrl);
  } else {
    const defUrl = "https://autos-rm47.github.io/autocaja/";
    writeConfig({ ...cfg, serverUrl: defUrl });
    loadServer(defUrl);
  }
}

ipcMain.handle("get-server-url", () => readConfig().serverUrl || "");
ipcMain.handle("set-server-url", (_ev, rawUrl) => {
  const url = normalizeUrl(rawUrl);
  try {
    new URL(url);
  } catch (_) {
    return { error: "Ingresá una URL válida (ej: https://tu-autocaja.onrender.com)" };
  }
  const cfg = readConfig();
  cfg.serverUrl = url;
  writeConfig(cfg);
  loadServer(url);
  return { ok: true };
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
