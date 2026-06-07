import { Router, type IRouter } from "express";
import { db, filesTable, conversations, teamMembershipsTable, usersTable, jobsTable } from "@workspace/db";
import { eq, and, or, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

function parseIntParam(raw: string | string[]): number {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(s, 10);
}

async function getTeamMembership(teamId: number, userId: number) {
  const [m] = await db
    .select()
    .from(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId)));
  return m ?? null;
}

router.get("/teams/:teamId/files", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const teamId = parseIntParam(req.params.teamId);

  if (isNaN(teamId)) {
    res.status(400).json({ error: "Invalid team ID" });
    return;
  }

  const membership = await getTeamMembership(teamId, session.userId);
  if (!membership) {
    res.status(403).json({ error: "Not a member of this team" });
    return;
  }

  const rows = await db
    .select({
      id: filesTable.id,
      userId: filesTable.userId,
      teamId: filesTable.teamId,
      originalName: filesTable.originalName,
      displayName: filesTable.displayName,
      tags: filesTable.tags,
      storedName: filesTable.storedName,
      mimeType: filesTable.mimeType,
      sizeBytes: filesTable.sizeBytes,
      filePath: filesTable.filePath,
      createdAt: filesTable.createdAt,
      uploaderName: usersTable.name,
    })
    .from(filesTable)
    .leftJoin(usersTable, eq(filesTable.userId, usersTable.id))
    .where(eq(filesTable.teamId, teamId));

  res.json(rows.map((r) => ({ ...r, uploaderName: r.uploaderName ?? null })));
});

router.get("/teams/:teamId/conversations", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const teamId = parseIntParam(req.params.teamId);

  if (isNaN(teamId)) {
    res.status(400).json({ error: "Invalid team ID" });
    return;
  }

  const membership = await getTeamMembership(teamId, session.userId);
  if (!membership) {
    res.status(403).json({ error: "Not a member of this team" });
    return;
  }

  const rows = await db
    .select({
      id: conversations.id,
      userId: conversations.userId,
      title: conversations.title,
      teamId: conversations.teamId,
      createdAt: conversations.createdAt,
      memberName: usersTable.name,
    })
    .from(conversations)
    .leftJoin(usersTable, eq(conversations.userId, usersTable.id))
    .where(eq(conversations.teamId, teamId));

  res.json(rows.map((c) => ({
    id: c.id,
    userId: c.userId ?? null,
    title: c.title,
    teamId: c.teamId ?? null,
    createdAt: c.createdAt,
    memberName: c.memberName ?? null,
  })));
});

router.post("/teams/:teamId/conversations", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const teamId = parseIntParam(req.params.teamId);

  if (isNaN(teamId)) {
    res.status(400).json({ error: "Invalid team ID" });
    return;
  }

  const membership = await getTeamMembership(teamId, session.userId);
  if (!membership) {
    res.status(403).json({ error: "Not a member of this team" });
    return;
  }

  const { title } = req.body;
  if (!title) {
    res.status(400).json({ error: "Title is required" });
    return;
  }

  const [conv] = await db.insert(conversations).values({
    userId: session.userId,
    teamId,
    title,
  }).returning();

  res.status(201).json({
    id: conv.id,
    userId: conv.userId ?? null,
    title: conv.title,
    teamId: conv.teamId ?? null,
    createdAt: conv.createdAt,
  });
});

router.get("/teams/:teamId/jobs", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const teamId = parseIntParam(req.params.teamId);

  if (isNaN(teamId)) {
    res.status(400).json({ error: "Invalid team ID" });
    return;
  }

  const membership = await getTeamMembership(teamId, session.userId);
  if (!membership) {
    res.status(403).json({ error: "Not a member of this team" });
    return;
  }

  const teamFileSubq = db.select({ id: filesTable.id }).from(filesTable).where(eq(filesTable.teamId, teamId));
  const teamConvSubq = db.select({ id: conversations.id }).from(conversations).where(eq(conversations.teamId, teamId));

  const teamJobs = await db
    .select()
    .from(jobsTable)
    .where(
      or(
        inArray(jobsTable.inputFileId, teamFileSubq),
        inArray(jobsTable.conversationId, teamConvSubq)
      )
    );

  res.json(teamJobs);
});

export default router;
