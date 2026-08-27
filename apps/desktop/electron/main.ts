import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULTS } from "@tacoos/shared";
import { app, BrowserWindow } from "electron";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * El servidor TacoOS corre DENTRO del proceso principal de Electron, no como
 * proceso hijo aparte: el proceso principal ya es un runtime Node completo,
 * así que no hace falta un `node` del sistema ni gestionar un child_process
 * (§01/§08 del plan — simplificación respecto al diagrama original).
 * Las rutas de datos se fijan por variables de entorno ANTES de importar el
 * servidor, porque su configuración se resuelve al cargarse el módulo.
 */
async function startEmbeddedServer(): Promise<void> {
  const userDataPath = app.getPath("userData");
  process.env.TACOOS_DB_PATH ??= path.join(userDataPath, "tacoos.db");
  process.env.TACOOS_ENV_PATH ??= path.join(userDataPath, ".env");
  process.env.PORT ??= String(DEFAULTS.serverPort);

  const { buildApp } = await import("@tacoos/server");
  const server = await buildApp({ migrationsFolder: path.join(dirname, "migrations") });
  await server.listen({ port: DEFAULTS.serverPort, host: "127.0.0.1" });
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#191d1a",
    webPreferences: {
      preload: path.join(dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    win.loadURL(devServerUrl);
  } else {
    win.loadFile(path.join(dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(async () => {
  await startEmbeddedServer();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
