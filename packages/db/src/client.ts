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
      /**
       * drizzle-orm/sqlite-proxy reconstruye cada fila por POSICIÓN, no por
       * nombre — pero node:sqlite, por defecto, entrega cada fila como un
       * objeto { columna: valor }. En un JOIN entre dos tablas que comparten
       * un nombre de columna (p. ej. `id` en `orders` y `delivery_orders`,
       * cualquier par de tablas de este esquema en realidad, todas tienen
       * `id`), ese objeto colapsa la columna repetida y el conteo de campos
       * ya no coincide con lo que drizzle espera: los valores se corren de
       * lugar en silencio. `setReturnArrays` hace que la fila se entregue ya
       * como arreglo posicional, sin pasar por un objeto — sin colisión
       * posible, sin necesidad de alias únicos en cada select.
       */
      stmt.setReturnArrays(true);
      // El tipo de StatementSync.all() no distingue el modo setReturnArrays: en runtime son arreglos, no objetos.
      const rows = stmt.all(...params) as unknown as unknown[][];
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
