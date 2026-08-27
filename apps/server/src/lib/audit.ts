import { generateId } from "@tacoos/shared";
import { schema, type TacoDb } from "@tacoos/db";

export interface AuditEntry {
  userId?: string;
  action: string;
  entity: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  deviceId?: string;
  ip?: string;
  severity?: "info" | "warning" | "critical";
}

export async function logAudit(db: TacoDb, entry: AuditEntry): Promise<void> {
  await db.insert(schema.auditLogs).values({
    id: generateId(),
    userId: entry.userId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    beforeJson: entry.before !== undefined ? JSON.stringify(entry.before) : undefined,
    afterJson: entry.after !== undefined ? JSON.stringify(entry.after) : undefined,
    deviceId: entry.deviceId,
    ip: entry.ip,
    severity: entry.severity ?? "info",
  });
}
