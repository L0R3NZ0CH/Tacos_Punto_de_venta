import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DatabaseSync } from "node:sqlite";
import { migrate } from "drizzle-orm/sqlite-proxy/migrator";
import { createDb, type TacoDb } from "./client.js";

const dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MIGRATIONS_FOLDER = path.join(dirname, "..", "migrations");

export async function applyMigrations(
  db: TacoDb,
  sqlite: DatabaseSync,
  migrationsFolder: string = DEFAULT_MIGRATIONS_FOLDER,
): Promise<void> {
  await migrate(
    db,
    async (queries) => {
      sqlite.exec("BEGIN");
      try {
        for (const query of queries) {
          if (query.trim().length === 0) continue;
          sqlite.exec(query);
        }
        sqlite.exec("COMMIT");
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
    },
    { migrationsFolder },
  );
}

async function main() {
  const dbPath = process.env.TACOOS_DB_PATH ?? "./tacoos.dev.db";
  const { db, sqlite } = createDb(dbPath);
  await applyMigrations(db, sqlite);
  console.log(`Migraciones aplicadas sobre ${dbPath}`);
}

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMainModule) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
