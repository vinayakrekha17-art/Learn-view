const { app, BrowserWindow, Tray, Menu, nativeImage, Notification, screen } = require("electron");
const express = require("express");
const path = require("path");
const fs = require("fs");
const http = require("http");

let mainWindow = null;
let widgetWindow = null;
let tray = null;
let staticServer = null;
let localPort = null;

const DEV_PORT = process.env.VITE_DEV_PORT || "5173";
const BUILD_DIR = path.join(__dirname, "../client/dist");
const BUILD_PATH = path.join(BUILD_DIR, "index.html");

app.setPath("userData", path.join(app.getPath("appData"), "StudyTrackerAI"));
app.commandLine.appendSwitch("disable-gpu-shader-disk-cache");

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const serverApp = express();
    serverApp.use(express.static(BUILD_DIR));
    serverApp.get(/.*/, (req, res) => {
      res.sendFile(BUILD_PATH);
    });

    staticServer = serverApp.listen(0, "127.0.0.1", () => {
      localPort = staticServer.address().port;
      resolve(localPort);
    });

    staticServer.on("error", reject);
  });
}

function checkPort(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}`, (res) => {
      resolve(res.statusCode === 200 || res.statusCode === 304);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1200, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function findDevPort() {
  const ports = [...new Set([DEV_PORT, "5173", "3000"])];
  for (const port of ports) {
    if (await checkPort(port)) return port;
  }
  return null;
}

async function getAppPort() {
  if (fs.existsSync(BUILD_PATH)) {
    if (!localPort) {
      await startStaticServer();
    }
    return localPort;
  }

  const devPort = await findDevPort();
  if (devPort) return devPort;

  // Fallback to launching static server anyway
  if (!localPort) {
    await startStaticServer();
  }
  return localPort;
}

async function loadWindow(win, route = "") {
  try {
    const port = await getAppPort();
    const cleanRoute = route.startsWith("/") ? route : `/${route}`;
    const url = `http://127.0.0.1:${port}${cleanRoute === "/" ? "" : cleanRoute}`;
    await win.loadURL(url);
  } catch (err) {
    console.error(`Failed to load URL for route ${route}:`, err.message);
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 960,
    minHeight: 640,
    title: "LearnView",
    backgroundColor: "#020617",
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  loadWindow(mainWindow, "/")
    .then(() => mainWindow.show())
    .catch((err) => {
      console.error("Failed to load dashboard:", err.message);
      mainWindow.show();
    });

  mainWindow.webContents.on("did-fail-load", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function createWidgetWindow() {
  const { width: screenW } = screen.getPrimaryDisplay().workAreaSize;

  widgetWindow = new BrowserWindow({
    width: 300,
    height: 190,
    x: screenW - 320,
    y: 24,
    alwaysOnTop: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    transparent: false,
    backgroundColor: "#0f172a",
    show: false,
    title: "Study Timer Mini Widget",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  widgetWindow.setAlwaysOnTop(true, "screen-saver");

  loadWindow(widgetWindow, "/widget")
    .then(() => widgetWindow.show())
    .catch((err) => {
      console.error("Failed to load widget:", err.message);
      widgetWindow.show();
    });

  widgetWindow.on("closed", () => {
    widgetWindow = null;
  });
}

function createTray() {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show Dashboard",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        } else {
          createMainWindow();
        }
      },
    },
    {
      label: "Show Floating Timer Widget",
      click: () => {
        if (widgetWindow) {
          widgetWindow.show();
        } else {
          createWidgetWindow();
        }
      },
    },
    {
      label: "Widget Only (Hide Dashboard)",
      click: () => {
        if (mainWindow) mainWindow.hide();
        if (widgetWindow) {
          widgetWindow.show();
        } else {
          createWidgetWindow();
        }
      },
    },
    { type: "separator" },
    {
      label: "Quit LearnView",
      click: () => app.quit(),
    },
  ]);

  tray.setToolTip("LearnView — AI-Powered Learning Platform | Learn Smarter. Grow Faster.");
  tray.setContextMenu(contextMenu);

  tray.on("double-click", () => {
    if (widgetWindow) {
      widgetWindow.show();
    } else {
      createWidgetWindow();
    }
  });
}

function showNotification(title, body) {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
}

app.whenReady().then(async () => {
  try {
    if (fs.existsSync(BUILD_PATH)) {
      await startStaticServer();
      console.log(`Serving app from http://127.0.0.1:${localPort}`);
    }

    createMainWindow();
    createWidgetWindow();
    createTray();
    showNotification(
      "LearnView",
      "Floating study timer is active! It stays on top of all desktop apps."
    );
  } catch (err) {
    console.error("App startup error:", err.message);
  }
});

app.on("window-all-closed", () => {
  if (staticServer) staticServer.close();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
    createWidgetWindow();
  }
});

app.on("before-quit", () => {
  if (staticServer) staticServer.close();
});
