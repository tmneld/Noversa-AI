import { Router, type IRouter } from "express";
import { db, alertsTable, orgMembershipsTable, usersTable, organizationsTable } from "@workspace/db";
import { eq, and, desc, isNull, not, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

async function getAdminMembership(orgId: number, userId: number) {
  const [m] = await db
    .select()
    .from(orgMembershipsTable)
    .where(
      and(
        eq(orgMembershipsTable.orgId, orgId),
        eq(orgMembershipsTable.userId, userId),
        sql`${orgMembershipsTable.role} IN ('owner', 'admin')`
      )
    );
  return m ?? null;
}

// GET /api/orgs/:id/alerts — list alerts for org (admin only)
router.get("/orgs/:id/alerts", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseInt(req.params.id as string, 10);
  if (isNaN(orgId)) { res.status(400).json({ error: "Invalid org ID" }); return; }

  if (!(await getAdminMembership(orgId, userId))) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  const resolvedFilter = req.query.resolved === "true";
  const alerts = await db
    .select()
    .from(alertsTable)
    .where(
      and(
        eq(alertsTable.orgId, orgId),
        eq(alertsTable.resolved, resolvedFilter)
      )
    )
    .orderBy(desc(alertsTable.createdAt))
    .limit(50);

  res.json(alerts);
});

// POST /api/orgs/:id/alerts/:alertId/resolve — resolve an alert
router.post("/orgs/:id/alerts/:alertId/resolve", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseInt(req.params.id as string, 10);
  const alertId = parseInt(req.params.alertId as string, 10);
  if (isNaN(orgId) || isNaN(alertId)) { res.status(400).json({ error: "Invalid ID" }); return; }

  if (!(await getAdminMembership(orgId, userId))) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  const [updated] = await db
    .update(alertsTable)
    .set({ resolved: true, resolvedAt: new Date() })
    .where(and(eq(alertsTable.id, alertId), eq(alertsTable.orgId, orgId)))
    .returning();

  if (!updated) { res.status(404).json({ error: "Alert not found" }); return; }
  res.json(updated);
});

// POST /api/orgs/:id/alerts/:alertId/seen — mark alert as seen
router.post("/orgs/:id/alerts/:alertId/seen", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseInt(req.params.id as string, 10);
  const alertId = parseInt(req.params.alertId as string, 10);
  if (isNaN(orgId) || isNaN(alertId)) { res.status(400).json({ error: "Invalid ID" }); return; }

  if (!(await getAdminMembership(orgId, userId))) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  await db
    .update(alertsTable)
    .set({ seen: true })
    .where(and(eq(alertsTable.id, alertId), eq(alertsTable.orgId, orgId)));

  res.json({ ok: true });
});

// GET /api/alerts/unread-count — unseen unresolved alert count across all admin orgs
router.get("/alerts/unread-count", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const adminOrgs = await db
    .select({ orgId: orgMembershipsTable.orgId })
    .from(orgMembershipsTable)
    .where(
      and(
        eq(orgMembershipsTable.userId, userId),
        sql`${orgMembershipsTable.role} IN ('owner', 'admin')`
      )
    );

  if (adminOrgs.length === 0) {
    res.json({ count: 0 });
    return;
  }

  const orgIds = adminOrgs.map((m) => m.orgId);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(alertsTable)
    .where(
      and(
        sql`${alertsTable.orgId} = ANY(${orgIds})`,
        eq(alertsTable.resolved, false),
        eq(alertsTable.seen, false)
      )
    );

  res.json({ count: count ?? 0 });
});

// POST /api/auth/digest-opt-in — toggle weekly digest opt-in for current user
router.post("/auth/digest-opt-in", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const { optIn } = req.body as { optIn?: boolean };
  if (typeof optIn !== "boolean") {
    res.status(400).json({ error: "optIn must be a boolean" });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set({ weeklyDigestOptIn: optIn })
    .where(eq(usersTable.id, userId))
    .returning({ id: usersTable.id, weeklyDigestOptIn: usersTable.weeklyDigestOptIn });

  res.json(updated);
});

// POST /api/orgs/:id/alert-email — toggle alert email opt-in for org (admin only)
router.post("/orgs/:id/alert-email", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseInt(req.params.id as string, 10);
  if (isNaN(orgId)) { res.status(400).json({ error: "Invalid org ID" }); return; }

  if (!(await getAdminMembership(orgId, userId))) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  const { optIn } = req.body as { optIn?: boolean };
  if (typeof optIn !== "boolean") {
    res.status(400).json({ error: "optIn must be a boolean" });
    return;
  }

  const [updated] = await db
    .update(organizationsTable)
    .set({ alertEmailOptIn: optIn })
    .where(eq(organizationsTable.id, orgId))
    .returning({ id: organizationsTable.id, alertEmailOptIn: organizationsTable.alertEmailOptIn });

  res.json(updated);
});

export default router;
