import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";
import electron from "vite-plugin-electron/simple";

/**
 * Las migraciones SQL son datos, no código: Rollup no las arrastra al
 * bundle. Sin copiarlas, la ruta relativa que packages/db calcula por
 * import.meta.url deja de existir en cuanto todo queda en un solo archivo.
 */
function copyMigrations(): Plugin {
  return {
    name: "copy-migrations",
    closeBundle() {
      const src = path.resolve(import.meta.dirname, "../../packages/db/migrations");
      const dest = path.resolve(import.meta.dirname, "dist-electron/migrations");
      fs.cpSync(src, dest, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    electron({
      main: {
        entry: "electron/main.ts",
        vite: {
          build: {
            outDir: "dist-electron",
            rollupOptions: {
              // @tacoos/server queda externo a propósito: es un árbol de
              // dependencias de Fastify con partes CJS (plugins, avvio) que
              // Rollup no reempaqueta de forma confiable en un proceso ESM.
              // Node lo resuelve en tiempo de ejecución desde node_modules,
              // igual que ya funciona en desarrollo vía tsx.
              external: ["electron", "@tacoos/server"],
            },
          },
          plugins: [copyMigrations()],
        },
      },
      preload: {
        input: "electron/preload.ts",
        vite: {
          build: {
            outDir: "dist-electron",
          },
        },
      },
    }),
  ],
});
