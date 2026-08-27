import { createDb, type TacoDb } from "./client.js";
import { applyMigrations } from "./migrate.js";
import { seedDatabase } from "./seed/seed.js";

export interface TestDb {
  db: TacoDb;
  close: () => void;
}

/** Base de datos SQLite en memoria, migrada (y opcionalmente sembrada) — para pruebas de integración. */
export async function createTestDb(options: { seed?: boolean } = {}): Promise<TestDb> {
  const { db, sqlite } = createDb(":memory:");
  await applyMigrations(db, sqlite);
  if (options.seed) {
    await seedDatabase(db);
  }
  return { db, close: () => sqlite.close() };
}
