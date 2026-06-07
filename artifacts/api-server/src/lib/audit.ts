import { db, orgAuditEventsTable } from "@workspace/db";
import { logger } from "./logger";

export interface AuditEventOpts {
  orgId: number;
  actorUserId: number;
  actorName: string;
  action: string;
  targetType?: string | null;
  targetId?: number | null;
  targetName?: string | null;
}

export async function emitAuditEvent(opts: AuditEventOpts): Promise<void> {
  try {
    await db.insert(orgAuditEventsTable).values({
      orgId: opts.orgId,
      actorUserId: opts.actorUserId,
      actorName: opts.actorName,
      action: opts.action,
      targetType: opts.targetType ?? null,
      targetId: opts.targetId ?? null,
      targetName: opts.targetName ?? null,
    });
  } catch (err) {
    logger.error({ err, opts }, "Failed to emit audit event");
  }
}
