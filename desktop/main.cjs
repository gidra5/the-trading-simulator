const { app, BrowserWindow, dialog, Menu, session, shell } = require("electron");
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
      icon: path.join(__dirname, "icon.png"),
      backgroundColor: "#101e2b",
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    // Only the two fixed browser destinations can leave the offline game.
    const feedback = "https://vmi3395973.contaboserver.net/game#feedback";
    game.webContents.setWindowOpenHandler(({ url }) => {
      if (url === feedback || url === "https://vmi3395973.contaboserver.net/partners") {
        shell.openExternal(url).catch(() => {
          dialog.showErrorBox("Could not open your browser", "Open this address in your browser.\n" + url);
        });
      }
      return { action: "deny" };
    });
    game.webContents.on("will-navigate", (e) => e.preventDefault());
    // The final renderer disappears before a pagehide write can commit on quit.
    let closing = false;
    game.on("close", async (event) => {
      if (game.webContents.isCrashed()) return;
      event.preventDefault();
      if (closing) return;
      closing = true;
      const saved = await game.webContents.executeJavaScript("window.capitalCitySaveOnExit?.()").catch(() => false);
      if (saved === false) {
        const { response } = await dialog.showMessageBox(game, {
          type: "warning",
          message: "Your last changes could not be saved.",
          detail: "Return to Settings to export a copy, or quit without saving.",
          buttons: ["Keep playing", "Quit without saving"],
          cancelId: 0,
          defaultId: 0,
        });
        if (response === 0) {
          closing = false;
          return;
        }
      }
      game.destroy();
    });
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
