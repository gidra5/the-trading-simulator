const { app, BrowserWindow, Menu, session } = require("electron");
const path = require("node:path");

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let game;
  app.on("second-instance", () => {
    if (game?.isMinimized()) game.restore();
    game?.focus();
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
    game = new BrowserWindow({
      width: 1440,
      height: 900,
      minWidth: 900,
      minHeight: 620,
      title: "Capital City",
      backgroundColor: "#101e2b",
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    game.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    game.webContents.on("will-navigate", (e) => e.preventDefault());
    game.webContents.on("before-input-event", (event, input) => {
      if (input.type !== "keyDown" || input.isAutoRepeat) return;
      if (input.key === "F11") {
        event.preventDefault();
        game.setFullScreen(!game.isFullScreen());
      }
    });
    game.once("ready-to-show", () => game.show());
    game.loadFile(path.join(__dirname, "index.html"));
  });
  app.on("window-all-closed", () => app.quit());
}
