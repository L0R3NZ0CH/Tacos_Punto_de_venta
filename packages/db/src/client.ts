import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as dbSchema from "./schema/index.js";

export type TacoDb = ReturnType<typeof createDb>["db"];

/**
 * node:sqlite (built-in desde Node 22.5, disponible en el Node que empaqueta
 * Electron) en vez de better-sqlite3: evita compilar un módulo nativo tanto
 * en desarrollo como al generar el instalador — el riesgo #2 de §14 del plan.
 * Se conecta a través de drizzle-orm/sqlite-proxy, que delega cada consulta
 * a esta función callback.
 */
export function createDb(filePath: string) {
  const sqlite = new DatabaseSync(filePath);
  sqlite.exec("PRAGMA journal_mode = WAL");
  sqlite.exec("PRAGMA synchronous = FULL");
  sqlite.exec("PRAGMA foreign_keys = ON");

  const db = drizzle(
    async (sql, params, method) => {
      const stmt = sqlite.prepare(sql);
      if (method === "run") {
        stmt.run(...params);
        return { rows: [] };
      }
      const rawRows = stmt.all(...params) as Record<string, unknown>[];
      const rows = rawRows.map((row) => Object.values(row));
      if (method === "get") {
        return { rows: rows[0] ?? [] };
      }
      return { rows };
    },
    { schema: dbSchema },
  );

  return { db, sqlite };
}

export * as schema from "./schema/index.js";
