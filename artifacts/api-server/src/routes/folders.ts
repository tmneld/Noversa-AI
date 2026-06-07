import { Router, type IRouter } from "express";
import { db, foldersTable, filesTable } from "@workspace/db";
import { eq, and, inArray, sql, isNull } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

function parseIntParam(raw: string | string[]): number {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(s, 10);
}

router.get("/folders", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  const folders = await db
    .select()
    .from(foldersTable)
    .where(eq(foldersTable.userId, userId))
    .orderBy(foldersTable.name);

  const counts = await db
    .select({
      folderId: filesTable.folderId,
      count: sql<number>`count(*)::int`,
    })
    .from(filesTable)
    .where(eq(filesTable.userId, userId))
    .groupBy(filesTable.folderId);

  const countMap = new Map<number, number>();
  for (const row of counts) {
    if (row.folderId != null) countMap.set(row.folderId, Number(row.count));
  }

  res.json(
    folders.map((f) => ({
      ...f,
      fileCount: countMap.get(f.id) ?? 0,
    })),
  );
});

router.post("/folders", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const color = typeof req.body?.color === "string" ? req.body.color : null;

  if (!name) {
    res.status(400).json({ error: "name is required" });
    return;
  }

  const [folder] = await db
    .insert(foldersTable)
    .values({ userId, name, color })
    .returning();

  res.status(201).json({ ...folder, fileCount: 0 });
});

router.patch("/folders/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const id = parseIntParam(req.params.id);

  const [existing] = await db
    .select()
    .from(foldersTable)
    .where(and(eq(foldersTable.id, id), eq(foldersTable.userId, userId)));
  if (!existing) {
    res.status(404).json({ error: "Folder not found" });
    return;
  }

  const updates: { name?: string; color?: string | null } = {};
  if (typeof req.body?.name === "string") {
    const trimmed = req.body.name.trim();
    if (!trimmed) {
      res.status(400).json({ error: "name cannot be blank" });
      return;
    }
    updates.name = trimmed;
  }
  if (req.body?.color !== undefined) {
    updates.color = req.body.color === null ? null : String(req.body.color);
  }
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db
    .update(foldersTable)
    .set(updates)
    .where(and(eq(foldersTable.id, id), eq(foldersTable.userId, userId)))
    .returning();

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(filesTable)
    .where(and(eq(filesTable.userId, userId), eq(filesTable.folderId, id)));

  res.json({ ...updated, fileCount: Number(count) });
});

router.delete("/folders/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const id = parseIntParam(req.params.id);

  const [existing] = await db
    .select()
    .from(foldersTable)
    .where(and(eq(foldersTable.id, id), eq(foldersTable.userId, userId)));
  if (!existing) {
    res.status(404).json({ error: "Folder not found" });
    return;
  }

  // Detach files (do not delete them)
  await db
    .update(filesTable)
    .set({ folderId: null })
    .where(and(eq(filesTable.userId, userId), eq(filesTable.folderId, id)));

  await db.delete(foldersTable).where(eq(foldersTable.id, id));

  res.status(204).end();
});

router.post("/files/bulk-move", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const ids = rawIds
    .map((v: unknown) => Number(v))
    .filter((n: number) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) {
    res.status(400).json({ error: "ids is required and must be non-empty" });
    return;
  }

  let folderId: number | null = null;
  if (req.body?.folderId !== undefined && req.body.folderId !== null) {
    folderId = Number(req.body.folderId);
    if (!Number.isInteger(folderId) || folderId <= 0) {
      res.status(400).json({ error: "folderId must be a positive integer or null" });
      return;
    }
    const [folder] = await db
      .select()
      .from(foldersTable)
      .where(and(eq(foldersTable.id, folderId), eq(foldersTable.userId, userId)));
    if (!folder) {
      res.status(404).json({ error: "Folder not found" });
      return;
    }
  }

  const owned = await db
    .select({ id: filesTable.id })
    .from(filesTable)
    .where(and(eq(filesTable.userId, userId), inArray(filesTable.id, ids)));
  const ownedIds = new Set(owned.map((r) => r.id));
  const allowed = ids.filter((id: number) => ownedIds.has(id));
  const failed = ids.filter((id: number) => !ownedIds.has(id));

  if (allowed.length > 0) {
    await db
      .update(filesTable)
      .set({ folderId })
      .where(and(eq(filesTable.userId, userId), inArray(filesTable.id, allowed)));
  }

  res.json({ moved: allowed.length, failed });
});

export default router;
