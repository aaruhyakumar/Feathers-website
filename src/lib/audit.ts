import { getDb, schema } from "@/db";
import type { AuthUser } from "@/lib/auth";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function recordAuditLog(params: {
  actor: Pick<AuthUser, "id" | "email" | "role"> | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
}): Promise<void> {
  const db = getDb();
  const actorUserId =
    params.actor?.id && UUID_RE.test(params.actor.id) ? params.actor.id : null;
  await db.insert(schema.auditLogs).values({
    actorUserId,
    actorEmail: params.actor?.email ?? "system",
    actorRole: params.actor?.role ?? "system",
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    beforeData: params.beforeData ?? null,
    afterData: params.afterData ?? null,
  });
}
