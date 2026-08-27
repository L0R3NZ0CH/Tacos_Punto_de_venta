import { createDb } from "../client.js";
import { ADMIN_TEMP_PASSWORD, seedDatabase } from "./seed.js";

async function main() {
  const dbPath = process.env.TACOOS_DB_PATH ?? "./tacoos.dev.db";
  const { db } = createDb(dbPath);

  const result = await seedDatabase(db);
  if (!result) {
    console.log("La base de datos ya tiene datos. No se vuelve a sembrar.");
    return;
  }

  console.log("Semilla completa.");
  console.log(`Usuario: ${result.adminUsername}`);
  console.log(`Contraseña temporal: ${ADMIN_TEMP_PASSWORD}`);
  console.log("Se pedirá cambiarla en el primer inicio de sesión.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
