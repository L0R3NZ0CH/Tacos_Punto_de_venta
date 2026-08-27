import { uuidv7 } from "uuidv7";

/** UUIDv7: ordenable por tiempo, único sin coordinación entre sucursales. */
export function generateId(): string {
  return uuidv7();
}
