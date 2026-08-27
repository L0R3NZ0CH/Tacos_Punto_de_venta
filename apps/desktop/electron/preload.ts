import { contextBridge } from "electron";

/**
 * Superficie mínima y explícita expuesta al renderer (§36): nada de
 * ipcRenderer genérico. Se amplía módulo por módulo según haga falta
 * (impresión, respaldos, etc.), nunca con un pase abierto a Node.
 */
contextBridge.exposeInMainWorld("tacoos", {
  apiBaseUrl: "http://127.0.0.1:4100",
});
