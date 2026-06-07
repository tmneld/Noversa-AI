import { Router, type IRouter } from "express";
import { db, organizationsTable, teamsTable, orgMembershipsTable, teamMembershipsTable, usersTable, orgAuditEventsTable } from "@workspace/db";
import { eq, and, inArray, desc, gte, lte, count, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { requireOrgRole } from "../middlewares/org-auth";
import { hasOrgRole, ASSIGNABLE_ROLES } from "../lib/org-roles";
import { emitAuditEvent } from "../lib/audit";

const router: IRouter = Router();

function p(raw: string | string[]): string {
  return Array.isArray(raw) ? raw[0] : raw;
}

function parseIntParam(raw: string | string[]): number {
  const n = parseInt(p(raw), 10);
  return n;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let suffix = 0;
  while (true) {
    const [existing] = await db.select().from(organizationsTable).where(eq(organizationsTable.slug, slug));
    if (!existing) return slug;
    suffix++;
    slug = `${base}-${suffix}`;
  }
}

async function getOrgMembership(orgId: number, userId: number) {
  const [m] = await db
    .select()
    .from(orgMembershipsTable)
    .where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, userId)));
  return m ?? null;
}

async function getTeamInOrg(orgId: number, teamId: number) {
  const [t] = await db
    .select()
    .from(teamsTable)
    .where(and(eq(teamsTable.id, teamId), eq(teamsTable.orgId, orgId)));
  return t ?? null;
}

async function getActorName(userId: number): Promise<string> {
  const [u] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
  return u?.name ?? "Unknown";
}

async function getSeatsUsed(orgId: number): Promise<number> {
  const [row] = await db
    .select({ cnt: count() })
    .from(orgMembershipsTable)
    .where(eq(orgMembershipsTable.orgId, orgId));
  return Number(row?.cnt ?? 0);
}

router.post("/orgs", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { name, slug: rawSlug, description } = req.body;

  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Organization name is required" });
    return;
  }

  const baseSlug = rawSlug && typeof rawSlug === "string" && rawSlug.trim()
    ? slugify(rawSlug.trim())
    : slugify(name.trim());
  const slug = await uniqueSlug(baseSlug);
  const [org] = await db
    .insert(organizationsTable)
    .values({ name: name.trim(), slug, description: description?.trim() ?? null })
    .returning();

  await db.insert(orgMembershipsTable).values({ orgId: org.id, userId: session.userId, role: "owner" });

  res.status(201).json({ ...org, role: "owner", seatsUsed: 1 });
});

router.get("/orgs", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const memberships = await db
    .select({ orgId: orgMembershipsTable.orgId, role: orgMembershipsTable.role })
    .from(orgMembershipsTable)
    .where(eq(orgMembershipsTable.userId, session.userId));

  if (memberships.length === 0) {
    res.json([]);
    return;
  }

  const orgIds = memberships.map((m) => m.orgId);
  const orgs = await db.select().from(organizationsTable).where(inArray(organizationsTable.id, orgIds));

  const result = orgs.map((org) => ({
    ...org,
    role: memberships.find((m) => m.orgId === org.id)?.role ?? "viewer",
  }));
  res.json(result);
});

router.get("/orgs/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, orgId));
  if (!org) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const seatsUsed = await getSeatsUsed(orgId);
  res.json({ ...org, role: membership.role, seatsUsed });
});

router.patch("/orgs/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const { name, description, logoUrl } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name.trim();
  if (description !== undefined) updates.description = description?.trim() ?? null;
  if (logoUrl !== undefined) updates.logoUrl = logoUrl ?? null;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [org] = await db
    .update(organizationsTable)
    .set(updates)
    .where(eq(organizationsTable.id, orgId))
    .returning();

  const actorName = await getActorName(session.userId);
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName, action: "settings.update" });

  res.json(org);
});

router.delete("/orgs/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || membership.role !== "owner") {
    res.status(403).json({ error: "Only the owner can delete an organization" });
    return;
  }

  const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, orgId));
  const actorName = await getActorName(session.userId);
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName, action: "org.delete", targetName: org?.name });

  await db.delete(organizationsTable).where(eq(organizationsTable.id, orgId));
  res.status(204).end();
});

router.post("/orgs/:id/members", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const actorMembership = await getOrgMembership(orgId, session.userId);
  if (!actorMembership || !hasOrgRole(actorMembership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const { email } = req.body;
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email is required" });
    return;
  }

  const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, orgId));
  const seatsUsed = await getSeatsUsed(orgId);
  if (org && seatsUsed >= org.seatCount) {
    res.status(402).json({
      error: "Seat limit reached",
      seatCount: org.seatCount,
      seatsUsed,
      upgradeRequired: true,
    });
    return;
  }

  const [targetUser] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase().trim()));
  if (!targetUser) {
    res.status(404).json({ error: "No user found with that email address" });
    return;
  }

  const existing = await getOrgMembership(orgId, targetUser.id);
  if (existing) {
    res.status(409).json({ error: "User is already a member of this organization" });
    return;
  }

  const [membership] = await db
    .insert(orgMembershipsTable)
    .values({ orgId, userId: targetUser.id, role: "editor" })
    .returning();

  const actorName = await getActorName(session.userId);
  void emitAuditEvent({
    orgId, actorUserId: session.userId, actorName, action: "member.add",
    targetType: "user", targetId: targetUser.id, targetName: targetUser.name ?? targetUser.email,
  });

  res.status(201).json(membership);
});

router.get("/orgs/:id/members", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const members = await db
    .select({
      id: orgMembershipsTable.id,
      userId: orgMembershipsTable.userId,
      role: orgMembershipsTable.role,
      joinedAt: orgMembershipsTable.joinedAt,
      name: usersTable.name,
      email: usersTable.email,
    })
    .from(orgMembershipsTable)
    .innerJoin(usersTable, eq(orgMembershipsTable.userId, usersTable.id))
    .where(eq(orgMembershipsTable.orgId, orgId));

  res.json(members);
});

router.patch("/orgs/:id/members/:userId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const targetUserId = parseIntParam(req.params.userId);

  const actorMembership = await getOrgMembership(orgId, session.userId);
  if (!actorMembership || !hasOrgRole(actorMembership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const targetMembership = await getOrgMembership(orgId, targetUserId);
  if (!targetMembership) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  if (targetMembership.role === "owner") {
    res.status(403).json({ error: "Cannot modify an owner's role" });
    return;
  }

  const { role } = req.body;
  if (!ASSIGNABLE_ROLES.filter((r) => r !== "owner").includes(role)) {
    res.status(400).json({ error: `Role must be one of: ${ASSIGNABLE_ROLES.filter((r) => r !== "owner").join(", ")}` });
    return;
  }

  const [updated] = await db
    .update(orgMembershipsTable)
    .set({ role })
    .where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, targetUserId)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  const [targetUser] = await db.select({ name: usersTable.name, email: usersTable.email }).from(usersTable).where(eq(usersTable.id, targetUserId));
  const actorName = await getActorName(session.userId);
  void emitAuditEvent({
    orgId, actorUserId: session.userId, actorName, action: "member.role_change",
    targetType: "user", targetId: targetUserId, targetName: targetUser?.name ?? targetUser?.email,
  });

  res.json(updated);
});

router.delete("/orgs/:id/members/:userId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const targetUserId = parseIntParam(req.params.userId);

  const actorMembership = await getOrgMembership(orgId, session.userId);
  const isSelf = targetUserId === session.userId;

  if (!actorMembership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  if (!isSelf && !hasOrgRole(actorMembership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  if (actorMembership.role === "owner" && isSelf) {
    res.status(400).json({ error: "Owner cannot leave the organization. Transfer ownership first." });
    return;
  }

  const targetMembership = await getOrgMembership(orgId, targetUserId);
  if (!targetMembership) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  if (!isSelf && targetMembership.role === "owner") {
    res.status(403).json({ error: "Cannot remove an owner from the organization" });
    return;
  }

  if (actorMembership.role === "admin" && targetMembership.role === "admin" && !isSelf) {
    res.status(403).json({ error: "Admins cannot remove other admins" });
    return;
  }

  const [targetUser] = await db.select({ name: usersTable.name, email: usersTable.email }).from(usersTable).where(eq(usersTable.id, targetUserId));
  const actorName = await getActorName(session.userId);

  const orgTeams = await db.select({ id: teamsTable.id }).from(teamsTable).where(eq(teamsTable.orgId, orgId));
  const orgTeamIds = orgTeams.map((t) => t.id);

  await db
    .delete(orgMembershipsTable)
    .where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, targetUserId)));

  if (orgTeamIds.length > 0) {
    await db
      .delete(teamMembershipsTable)
      .where(and(eq(teamMembershipsTable.userId, targetUserId), inArray(teamMembershipsTable.teamId, orgTeamIds)));
  }

  void emitAuditEvent({
    orgId, actorUserId: session.userId, actorName, action: isSelf ? "member.leave" : "member.remove",
    targetType: "user", targetId: targetUserId, targetName: targetUser?.name ?? targetUser?.email,
  });

  res.status(204).end();
});

router.get("/orgs/:id/seats", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const [org] = await db.select({ seatCount: organizationsTable.seatCount }).from(organizationsTable).where(eq(organizationsTable.id, orgId));
  const seatsUsed = await getSeatsUsed(orgId);

  res.json({ seatCount: org?.seatCount ?? 5, seatsUsed });
});

router.patch("/orgs/:id/seats", requireAuth, requireOrgRole("admin"), async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const { seatCount } = req.body;
  if (typeof seatCount !== "number" || seatCount < 1) {
    res.status(400).json({ error: "seatCount must be a positive integer" });
    return;
  }

  const seatsUsed = await getSeatsUsed(orgId);
  if (seatCount < seatsUsed) {
    res.status(400).json({ error: `Cannot reduce seats below current usage (${seatsUsed} seats used)` });
    return;
  }

  const [org] = await db
    .update(organizationsTable)
    .set({ seatCount })
    .where(eq(organizationsTable.id, orgId))
    .returning();

  const actorName = await getActorName(session.userId);
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName, action: "billing.seats_updated", targetName: `${seatCount} seats` });

  res.json({ seatCount: org.seatCount, seatsUsed });
});

router.get("/orgs/:id/audit", requireAuth, requireOrgRole("admin"), async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const { action, from, to, limit: rawLimit } = req.query as Record<string, string>;
  const limit = Math.min(parseInt(rawLimit ?? "100", 10) || 100, 500);

  const conditions = [eq(orgAuditEventsTable.orgId, orgId)];
  if (action) conditions.push(eq(orgAuditEventsTable.action, action));
  if (from) {
    const d = new Date(from);
    if (!isNaN(d.getTime())) conditions.push(gte(orgAuditEventsTable.createdAt, d));
  }
  if (to) {
    const d = new Date(to);
    if (!isNaN(d.getTime())) conditions.push(lte(orgAuditEventsTable.createdAt, d));
  }

  const events = await db
    .select()
    .from(orgAuditEventsTable)
    .where(and(...conditions))
    .orderBy(desc(orgAuditEventsTable.createdAt))
    .limit(limit);

  res.json(events);
});

router.get("/orgs/:id/audit/export.csv", requireAuth, requireOrgRole("admin"), async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const { action, from, to } = req.query as Record<string, string>;
  const conditions = [eq(orgAuditEventsTable.orgId, orgId)];
  if (action) conditions.push(eq(orgAuditEventsTable.action, action));
  if (from) {
    const d = new Date(from);
    if (!isNaN(d.getTime())) conditions.push(gte(orgAuditEventsTable.createdAt, d));
  }
  if (to) {
    const d = new Date(to);
    if (!isNaN(d.getTime())) conditions.push(lte(orgAuditEventsTable.createdAt, d));
  }

  const events = await db
    .select()
    .from(orgAuditEventsTable)
    .where(and(...conditions))
    .orderBy(desc(orgAuditEventsTable.createdAt))
    .limit(5000);

  const csvEscape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const header = ["timestamp", "actor", "action", "target_type", "target_id", "target"];
  const rows = events.map((e) => [
    e.createdAt.toISOString(),
    e.actorName,
    e.action,
    e.targetType ?? "",
    e.targetId ?? "",
    e.targetName ?? "",
  ].map(csvEscape).join(","));

  const csv = [header.join(","), ...rows].join("\n");

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="org-${orgId}-audit-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(csv);
});

router.post("/orgs/:id/teams", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const { name, description } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Team name is required" });
    return;
  }

  const [team] = await db
    .insert(teamsTable)
    .values({ orgId, name: name.trim(), description: description?.trim() ?? null })
    .returning();

  await db.insert(teamMembershipsTable).values({ teamId: team.id, userId: session.userId, role: "lead" });

  const actorName = await getActorName(session.userId);
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName, action: "team.create", targetType: "team", targetId: team.id, targetName: team.name });

  res.status(201).json(team);
});

router.get("/orgs/:id/teams", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const teams = await db.select().from(teamsTable).where(eq(teamsTable.orgId, orgId));
  res.json(teams);
});

router.get("/orgs/:id/my-teams", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const myTeams = await db
    .select({
      id: teamsTable.id,
      orgId: teamsTable.orgId,
      name: teamsTable.name,
      description: teamsTable.description,
      createdAt: teamsTable.createdAt,
      updatedAt: teamsTable.updatedAt,
    })
    .from(teamMembershipsTable)
    .innerJoin(teamsTable, and(eq(teamMembershipsTable.teamId, teamsTable.id), eq(teamsTable.orgId, orgId)))
    .where(eq(teamMembershipsTable.userId, userId));

  res.json(myTeams);
});

router.get("/orgs/:id/teams/:teamId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const [team] = await db
    .select()
    .from(teamsTable)
    .where(and(eq(teamsTable.id, teamId), eq(teamsTable.orgId, orgId)));

  if (!team) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  res.json(team);
});

router.patch("/orgs/:id/teams/:teamId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const { name, description } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name.trim();
  if (description !== undefined) updates.description = description?.trim() ?? null;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [team] = await db
    .update(teamsTable)
    .set(updates)
    .where(and(eq(teamsTable.id, teamId), eq(teamsTable.orgId, orgId)))
    .returning();

  if (!team) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  res.json(team);
});

router.delete("/orgs/:id/teams/:teamId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [team] = await db.select().from(teamsTable).where(and(eq(teamsTable.id, teamId), eq(teamsTable.orgId, orgId)));
  const actorName = await getActorName(session.userId);
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName, action: "team.delete", targetType: "team", targetId: teamId, targetName: team?.name });

  await db.delete(teamsTable).where(and(eq(teamsTable.id, teamId), eq(teamsTable.orgId, orgId)));
  res.status(204).end();
});

router.get("/orgs/:id/teams/:teamId/members", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  const team = await getTeamInOrg(orgId, teamId);
  if (!team) {
    res.status(404).json({ error: "Team not found" });
    return;
  }

  const members = await db
    .select({
      id: teamMembershipsTable.id,
      userId: teamMembershipsTable.userId,
      role: teamMembershipsTable.role,
      joinedAt: teamMembershipsTable.joinedAt,
      name: usersTable.name,
      email: usersTable.email,
    })
    .from(teamMembershipsTable)
    .innerJoin(usersTable, eq(teamMembershipsTable.userId, usersTable.id))
    .where(eq(teamMembershipsTable.teamId, teamId));

  res.json(members);
});

router.post("/orgs/:id/teams/:teamId/members", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const team = await getTeamInOrg(orgId, teamId);
  if (!team) {
    res.status(404).json({ error: "Team not found" });
    return;
  }

  const { userId, role = "member" } = req.body;
  if (!userId) {
    res.status(400).json({ error: "userId is required" });
    return;
  }

  const allowedTeamRoles = ["lead", "member"];
  if (!allowedTeamRoles.includes(role)) {
    res.status(400).json({ error: "Role must be lead or member" });
    return;
  }

  const targetMembership = await getOrgMembership(orgId, userId);
  if (!targetMembership) {
    res.status(400).json({ error: "User is not a member of this organization" });
    return;
  }

  const [tm] = await db
    .insert(teamMembershipsTable)
    .values({ teamId, userId, role })
    .onConflictDoUpdate({ target: [teamMembershipsTable.teamId, teamMembershipsTable.userId], set: { role } })
    .returning();

  res.status(201).json(tm);
});

router.delete("/orgs/:id/teams/:teamId/members/:userId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);
  const targetUserId = parseIntParam(req.params.userId);

  const membership = await getOrgMembership(orgId, session.userId);
  const isSelf = targetUserId === session.userId;

  if (!membership) {
    res.status(404).json({ error: "Organization not found" });
    return;
  }

  if (!isSelf && !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const team = await getTeamInOrg(orgId, teamId);
  if (!team) {
    res.status(404).json({ error: "Team not found" });
    return;
  }

  await db
    .delete(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, targetUserId)));

  res.status(204).end();
});

export default router;
