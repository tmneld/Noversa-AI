import { Router, type IRouter } from "express";
import { db, invitationsTable, organizationsTable, teamsTable, orgMembershipsTable, teamMembershipsTable, usersTable } from "@workspace/db";
import { eq, and, isNull, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { randomBytes } from "crypto";
import { sendInviteEmail } from "../lib/email.js";
import { emitAuditEvent } from "../lib/audit";
import { hasOrgRole } from "../lib/org-roles";

const router: IRouter = Router();

function p(raw: string | string[]): string {
  return Array.isArray(raw) ? raw[0] : raw;
}

function parseIntParam(raw: string | string[]): number {
  const n = parseInt(p(raw), 10);
  return n; // NaN if non-numeric
}

async function getOrgMembership(orgId: number, userId: number) {
  const [m] = await db
    .select()
    .from(orgMembershipsTable)
    .where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, userId)));
  return m ?? null;
}

router.post("/orgs/:id/invites", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const { email, role = "editor", teamId, expiresInDays } = req.body;
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email is required" });
    return;
  }

  const allowedRoles = ["admin", "editor", "viewer"];
  if (!allowedRoles.includes(role)) {
    res.status(400).json({ error: "Role must be admin, editor, or viewer" });
    return;
  }

  if (teamId) {
    const [team] = await db
      .select()
      .from(teamsTable)
      .where(and(eq(teamsTable.id, Number(teamId)), eq(teamsTable.orgId, orgId)));
    if (!team) {
      res.status(400).json({ error: "Team does not belong to this organization" });
      return;
    }
  }

  const [inviteOrg] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, orgId));
  const [seatRow] = await db.select({ cnt: count() }).from(orgMembershipsTable).where(eq(orgMembershipsTable.orgId, orgId));
  const seatsUsed = Number(seatRow?.cnt ?? 0);
  if (inviteOrg && seatsUsed >= inviteOrg.seatCount) {
    res.status(402).json({ error: "Seat limit reached", seatCount: inviteOrg.seatCount, seatsUsed, upgradeRequired: true });
    return;
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = expiresInDays
    ? new Date(Date.now() + Number(expiresInDays) * 86400_000)
    : new Date(Date.now() + 7 * 86400_000);

  const [invitation] = await db
    .insert(invitationsTable)
    .values({
      orgId,
      teamId: teamId ? Number(teamId) : null,
      token,
      email: email.toLowerCase().trim(),
      role,
      invitedByUserId: session.userId,
      expiresAt,
    })
    .returning();

  const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, orgId));
  const [inviter] = await db
    .select({ name: usersTable.name })
    .from(usersTable)
    .where(eq(usersTable.id, session.userId));

  const domains = (process.env.REPLIT_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const appHost = domains[0] ?? req.get("host") ?? "localhost";
  const inviteUrl = `https://${appHost}/join/${token}`;

  const emailResult = await sendInviteEmail({
    to: email.toLowerCase().trim(),
    inviterName: inviter?.name ?? "A teammate",
    orgName: org?.name ?? "your organization",
    inviteUrl,
    expiresAt,
  });

  const [inviter2] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({
    orgId, actorUserId: session.userId, actorName: inviter2?.name ?? "Unknown",
    action: "invite.create", targetType: "invitation", targetName: email.toLowerCase().trim(),
  });

  res.status(201).json({
    ...invitation,
    inviteUrl,
    orgName: org?.name,
    emailSent: emailResult.sent,
    emailError: emailResult.error ?? null,
  });
});

router.get("/orgs/:id/invites", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const invites = await db
    .select()
    .from(invitationsTable)
    .where(and(eq(invitationsTable.orgId, orgId), isNull(invitationsTable.acceptedAt)));

  res.json(invites);
});

router.delete("/orgs/:id/invites/:inviteId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const inviteId = parseIntParam(req.params.inviteId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [inv] = await db.select({ email: invitationsTable.email }).from(invitationsTable).where(and(eq(invitationsTable.id, inviteId), eq(invitationsTable.orgId, orgId)));
  await db
    .delete(invitationsTable)
    .where(and(eq(invitationsTable.id, inviteId), eq(invitationsTable.orgId, orgId)));

  const [actor] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName: actor?.name ?? "Unknown", action: "invite.revoke", targetType: "invitation", targetName: inv?.email });

  res.status(204).end();
});

router.get("/invites/:token", async (req, res): Promise<void> => {
  const token = p(req.params.token);

  const [invite] = await db
    .select({
      id: invitationsTable.id,
      orgId: invitationsTable.orgId,
      teamId: invitationsTable.teamId,
      email: invitationsTable.email,
      role: invitationsTable.role,
      acceptedAt: invitationsTable.acceptedAt,
      expiresAt: invitationsTable.expiresAt,
      createdAt: invitationsTable.createdAt,
      orgName: organizationsTable.name,
      orgSlug: organizationsTable.slug,
    })
    .from(invitationsTable)
    .innerJoin(organizationsTable, eq(invitationsTable.orgId, organizationsTable.id))
    .where(eq(invitationsTable.token, token));

  if (!invite) {
    res.status(404).json({ error: "Invitation not found" });
    return;
  }

  if (invite.acceptedAt) {
    res.status(410).json({ error: "Invitation already accepted" });
    return;
  }

  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    res.status(410).json({ error: "Invitation has expired" });
    return;
  }

  if (invite.teamId) {
    const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, invite.teamId));
    res.json({ ...invite, teamName: team?.name ?? null });
    return;
  }

  res.json({ ...invite, teamName: null });
});

const LINK_INVITE_SENTINEL = "";

router.post("/orgs/:id/invite-link", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const { role = "editor", expiresInDays } = req.body;
  const allowedRoles = ["admin", "editor", "viewer"];
  if (!allowedRoles.includes(role)) {
    res.status(400).json({ error: "Role must be admin, editor, or viewer" });
    return;
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = expiresInDays
    ? new Date(Date.now() + Number(expiresInDays) * 86400_000)
    : new Date(Date.now() + 30 * 86400_000);

  const [invitation] = await db
    .insert(invitationsTable)
    .values({
      orgId,
      teamId: null,
      token,
      email: LINK_INVITE_SENTINEL,
      role,
      invitedByUserId: session.userId,
      expiresAt,
    })
    .returning();

  const domains = (process.env.REPLIT_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const appHost = domains[0] ?? req.get("host") ?? "localhost";
  const inviteUrl = `https://${appHost}/join/${token}`;

  const [actorForLink] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName: actorForLink?.name ?? "Unknown", action: "invite.link_create", targetType: "link_invite", targetName: `org link (${role})` });

  res.status(201).json({ ...invitation, inviteUrl });
});

router.post("/orgs/:id/teams/:teamId/invite-link", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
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

  const { expiresInDays } = req.body ?? {};
  const token = randomBytes(32).toString("hex");
  const expiresAt = expiresInDays
    ? new Date(Date.now() + Number(expiresInDays) * 86400_000)
    : new Date(Date.now() + 30 * 86400_000);

  const [invitation] = await db
    .insert(invitationsTable)
    .values({
      orgId,
      teamId,
      token,
      email: LINK_INVITE_SENTINEL,
      role: "editor",
      invitedByUserId: session.userId,
      expiresAt,
    })
    .returning();

  const domains = (process.env.REPLIT_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const appHost = domains[0] ?? req.get("host") ?? "localhost";
  const inviteUrl = `https://${appHost}/join/${token}`;

  const [actorForTeamLink] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName: actorForTeamLink?.name ?? "Unknown", action: "invite.link_create", targetType: "team_link_invite", targetId: teamId, targetName: `team link (editor)` });

  res.status(201).json({ ...invitation, inviteUrl });
});

router.get("/orgs/:id/link-invites", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const linkInvites = await db
    .select()
    .from(invitationsTable)
    .where(and(eq(invitationsTable.orgId, orgId), eq(invitationsTable.email, LINK_INVITE_SENTINEL), isNull(invitationsTable.teamId)));

  const domains = (process.env.REPLIT_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const appHost = domains[0] ?? req.get("host") ?? "localhost";

  const result = linkInvites.map((inv) => ({
    ...inv,
    inviteUrl: `https://${appHost}/join/${inv.token}`,
  }));

  res.json(result);
});

router.delete("/orgs/:id/link-invites/:inviteId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const inviteId = parseIntParam(req.params.inviteId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db
    .delete(invitationsTable)
    .where(
      and(
        eq(invitationsTable.id, inviteId),
        eq(invitationsTable.orgId, orgId),
        eq(invitationsTable.email, LINK_INVITE_SENTINEL),
        isNull(invitationsTable.teamId),
      )
    );

  const [actor] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName: actor?.name ?? "Unknown", action: "invite.link_revoke", targetType: "link_invite" });

  res.status(204).end();
});

router.get("/orgs/:id/teams/:teamId/link-invites", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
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

  const linkInvites = await db
    .select()
    .from(invitationsTable)
    .where(
      and(
        eq(invitationsTable.orgId, orgId),
        eq(invitationsTable.teamId, teamId),
        eq(invitationsTable.email, LINK_INVITE_SENTINEL),
      )
    );

  const domains = (process.env.REPLIT_DOMAINS ?? "").split(",").map((d) => d.trim()).filter(Boolean);
  const appHost = domains[0] ?? req.get("host") ?? "localhost";

  const result = linkInvites.map((inv) => ({
    ...inv,
    inviteUrl: `https://${appHost}/join/${inv.token}`,
  }));

  res.json(result);
});

router.delete("/orgs/:id/teams/:teamId/link-invites/:inviteId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const orgId = parseIntParam(req.params.id);
  const teamId = parseIntParam(req.params.teamId);
  const inviteId = parseIntParam(req.params.inviteId);

  const membership = await getOrgMembership(orgId, session.userId);
  if (!membership || !hasOrgRole(membership.role, "admin")) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db
    .delete(invitationsTable)
    .where(
      and(
        eq(invitationsTable.id, inviteId),
        eq(invitationsTable.orgId, orgId),
        eq(invitationsTable.teamId, teamId),
        eq(invitationsTable.email, LINK_INVITE_SENTINEL),
      )
    );

  const [actor2] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({ orgId, actorUserId: session.userId, actorName: actor2?.name ?? "Unknown", action: "invite.link_revoke", targetType: "team_link_invite", targetId: teamId });

  res.status(204).end();
});

router.post("/invites/:token/accept", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const token = p(req.params.token);

  const [invite] = await db.select().from(invitationsTable).where(eq(invitationsTable.token, token));

  if (!invite) {
    res.status(404).json({ error: "Invitation not found" });
    return;
  }

  if (invite.acceptedAt) {
    res.status(410).json({ error: "Invitation already accepted" });
    return;
  }

  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    res.status(410).json({ error: "Invitation has expired" });
    return;
  }

  const isLinkInvite = invite.email === LINK_INVITE_SENTINEL;

  if (!isLinkInvite) {
    const [acceptingUser] = await db
      .select({ email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, session.userId));

    if (!acceptingUser || acceptingUser.email.toLowerCase() !== invite.email.toLowerCase()) {
      res.status(403).json({ error: "This invitation was sent to a different email address" });
      return;
    }
  }

  const [org] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, invite.orgId));
  const [seatRow] = await db.select({ cnt: count() }).from(orgMembershipsTable).where(eq(orgMembershipsTable.orgId, invite.orgId));
  const seatsUsed = Number(seatRow?.cnt ?? 0);
  if (org && seatsUsed >= org.seatCount) {
    res.status(402).json({ error: "Seat limit reached", seatCount: org.seatCount, seatsUsed, upgradeRequired: true });
    return;
  }

  const normalizedRole = invite.role === "member" ? "editor" : invite.role;
  await db
    .insert(orgMembershipsTable)
    .values({ orgId: invite.orgId, userId: session.userId, role: normalizedRole })
    .onConflictDoNothing();

  if (invite.teamId) {
    const [team] = await db
      .select()
      .from(teamsTable)
      .where(and(eq(teamsTable.id, invite.teamId), eq(teamsTable.orgId, invite.orgId)));
    if (team) {
      await db
        .insert(teamMembershipsTable)
        .values({ teamId: invite.teamId, userId: session.userId, role: "member" })
        .onConflictDoNothing();
    }
  }

  await db
    .update(invitationsTable)
    .set({ acceptedAt: new Date() })
    .where(eq(invitationsTable.token, token));

  const [orgForRes] = await db.select().from(organizationsTable).where(eq(organizationsTable.id, invite.orgId));
  const [acceptingUser] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
  void emitAuditEvent({
    orgId: invite.orgId, actorUserId: session.userId, actorName: acceptingUser?.name ?? "Unknown",
    action: "invite.accept", targetType: "invitation", targetName: invite.email || "link invite",
  });
  res.json({ message: "Invitation accepted", orgId: invite.orgId, orgName: orgForRes?.name });
});

export default router;
