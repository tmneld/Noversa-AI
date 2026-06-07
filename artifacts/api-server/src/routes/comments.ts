import { Router, type IRouter } from "express";
import { db, fileCommentsTable, filesTable, usersTable, fileSharesTable, teamMembershipsTable } from "@workspace/db";
import { eq, and, or, ilike, isNull } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";

const router: IRouter = Router();

async function getFileWithOwner(fileId: number): Promise<{ id: number; userId: number | null; teamId: number | null } | null> {
  const [file] = await db.select({ id: filesTable.id, userId: filesTable.userId, teamId: filesTable.teamId })
    .from(filesTable)
    .where(eq(filesTable.id, fileId));
  return file ?? null;
}

async function canAccessFile(fileId: number, userId: number): Promise<boolean> {
  const file = await getFileWithOwner(fileId);
  if (!file) return false;
  if (file.userId === userId) return true;
  // Team membership access
  if (file.teamId != null) {
    const [membership] = await db.select({ id: teamMembershipsTable.id })
      .from(teamMembershipsTable)
      .where(and(eq(teamMembershipsTable.teamId, file.teamId), eq(teamMembershipsTable.userId, userId)));
    if (membership) return true;
  }
  // Direct user share
  const [share] = await db.select({ id: fileSharesTable.id })
    .from(fileSharesTable)
    .where(and(eq(fileSharesTable.fileId, fileId), eq(fileSharesTable.sharedWithUserId, userId)));
  return !!share;
}

async function ownsFile(fileId: number, userId: number): Promise<boolean> {
  const [file] = await db.select({ id: filesTable.id })
    .from(filesTable)
    .where(and(eq(filesTable.id, fileId), eq(filesTable.userId, userId)));
  return !!file;
}

function extractMentions(body: string): string[] {
  const matches = body.match(/@([\w.+-]+@[\w.-]+\.[a-z]{2,}|[\w]+)/gi) ?? [];
  return [...new Set(matches.map((m) => m.slice(1).toLowerCase()))];
}

// Helper: return all file IDs in the version chain that includes fileId (up + down).
// Used to validate restore requests.
async function getChainIds(fileId: number): Promise<Set<number>> {
  // Walk up to find root (max 20 hops)
  let rootId = fileId;
  let currentId = fileId;
  for (let i = 0; i < 20; i++) {
    const [row] = await db.select({ parentFileId: filesTable.parentFileId })
      .from(filesTable).where(eq(filesTable.id, currentId));
    if (!row || !row.parentFileId) break;
    rootId = row.parentFileId;
    currentId = row.parentFileId;
  }
  // Walk down from root using recursive CTE
  const result = await db.execute(sql`
    WITH RECURSIVE chain AS (
      SELECT id FROM files WHERE id = ${rootId}
      UNION ALL
      SELECT f.id FROM files f INNER JOIN chain c ON f.parent_file_id = c.id
    )
    SELECT id FROM chain
  `);
  return new Set((result.rows ?? []).map((r: any) => Number(r.id)));
}

// GET /api/files/:id/collaborators — return collaborators for @mention autocomplete
router.get("/files/:id/collaborators", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const fileId = parseInt(req.params.id as string, 10);

  if (!(await canAccessFile(fileId, userId))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const file = await getFileWithOwner(fileId);
  if (!file) { res.status(404).json({ error: "File not found" }); return; }

  // Gather all user IDs with access: owner + direct-share recipients + team members (if team file)
  const sharedRows = await db
    .select({ sharedWithUserId: fileSharesTable.sharedWithUserId })
    .from(fileSharesTable)
    .where(eq(fileSharesTable.fileId, fileId));

  const idSet = new Set<number>();
  if (file.userId != null) idSet.add(file.userId);
  for (const r of sharedRows) { if (r.sharedWithUserId != null) idSet.add(r.sharedWithUserId); }

  // Include team members so @mention autocomplete covers all teammates on a team file
  if (file.teamId != null) {
    const teamMembers = await db
      .select({ userId: teamMembershipsTable.userId })
      .from(teamMembershipsTable)
      .where(eq(teamMembershipsTable.teamId, file.teamId));
    for (const m of teamMembers) { if (m.userId != null) idSet.add(m.userId); }
  }

  // Exclude the requesting user from their own autocomplete list
  idSet.delete(userId);

  if (idSet.size === 0) {
    res.json([]);
    return;
  }

  const collaboratorIds = Array.from(idSet);
  const collaborators = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(sql`${usersTable.id} = ANY(${collaboratorIds})`);

  res.json(collaborators);
});

// GET /api/files/:id/comments
router.get("/files/:id/comments", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const fileId = parseInt(req.params.id as string, 10);

  if (!(await canAccessFile(fileId, userId))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const comments = await db
    .select({
      id: fileCommentsTable.id,
      fileId: fileCommentsTable.fileId,
      userId: fileCommentsTable.userId,
      body: fileCommentsTable.body,
      parentId: fileCommentsTable.parentId,
      createdAt: fileCommentsTable.createdAt,
      updatedAt: fileCommentsTable.updatedAt,
      authorName: usersTable.name,
      authorEmail: usersTable.email,
    })
    .from(fileCommentsTable)
    .innerJoin(usersTable, eq(fileCommentsTable.userId, usersTable.id))
    .where(eq(fileCommentsTable.fileId, fileId))
    .orderBy(fileCommentsTable.createdAt);

  res.json(comments);
});

// POST /api/files/:id/comments
router.post("/files/:id/comments", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const fileId = parseInt(req.params.id as string, 10);
  const { body, parentId } = req.body as { body?: string; parentId?: number | null };

  if (!body?.trim()) {
    res.status(400).json({ error: "Comment body is required" });
    return;
  }

  if (!(await canAccessFile(fileId, userId))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const [comment] = await db
    .insert(fileCommentsTable)
    .values({
      fileId,
      userId,
      body: body.trim(),
      parentId: parentId ?? null,
    })
    .returning();

  // Handle @mentions: only the file OWNER can grant access via mentions.
  // For non-owners, we still signal existing shares as unread (seenAt = null)
  // so collaborators already on the file get notified, but no new access is granted.
  const isOwner = await ownsFile(fileId, userId);
  const mentions = extractMentions(body);

  if (mentions.length > 0) {
    for (const mention of mentions) {
      try {
        // Find user by email or name
        const candidates = await db
          .select({ id: usersTable.id, email: usersTable.email })
          .from(usersTable)
          .where(
            or(
              eq(usersTable.email, mention),
              ilike(usersTable.name, mention)
            )
          );

        for (const targetUser of candidates) {
          if (targetUser.id === userId) continue;

          // Check if target already has a share record
          const [existing] = await db
            .select({ id: fileSharesTable.id })
            .from(fileSharesTable)
            .where(
              and(
                eq(fileSharesTable.fileId, fileId),
                eq(fileSharesTable.sharedWithUserId, targetUser.id)
              )
            );

          if (existing) {
            // Reset seenAt to null so the unread mention indicator re-surfaces
            await db.update(fileSharesTable)
              .set({ seenAt: null })
              .where(eq(fileSharesTable.id, existing.id));
          } else if (isOwner) {
            // Only the file owner can grant access to new users via mentions
            await db.insert(fileSharesTable).values({
              fileId,
              ownerId: userId,
              shareToken: randomUUID(),
              sharedWithUserId: targetUser.id,
              seenAt: null,
            });
          }
          // If commenter is not the owner AND the target isn't already shared: no action
          // (non-owners cannot grant file access to new users)
        }
      } catch (err) {
        req.log.warn({ err, mention }, "Failed to process mention notification");
      }
    }
  }

  // Fetch the inserted comment with author info
  const [full] = await db
    .select({
      id: fileCommentsTable.id,
      fileId: fileCommentsTable.fileId,
      userId: fileCommentsTable.userId,
      body: fileCommentsTable.body,
      parentId: fileCommentsTable.parentId,
      createdAt: fileCommentsTable.createdAt,
      updatedAt: fileCommentsTable.updatedAt,
      authorName: usersTable.name,
      authorEmail: usersTable.email,
    })
    .from(fileCommentsTable)
    .innerJoin(usersTable, eq(fileCommentsTable.userId, usersTable.id))
    .where(eq(fileCommentsTable.id, comment.id));

  res.status(201).json(full);
});

// DELETE /api/comments/:id
router.delete("/comments/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const commentId = parseInt(req.params.id as string, 10);

  const [comment] = await db
    .select()
    .from(fileCommentsTable)
    .where(eq(fileCommentsTable.id, commentId));

  if (!comment) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }

  // Allow deletion if: user wrote the comment OR user owns the file
  const isAuthor = comment.userId === userId;
  const isOwner = await ownsFile(comment.fileId, userId);
  if (!isAuthor && !isOwner) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  await db.delete(fileCommentsTable).where(eq(fileCommentsTable.id, commentId));
  res.sendStatus(204);
});

// GET /api/files/:id/versions — return the version chain for this file
router.get("/files/:id/versions", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const fileId = parseInt(req.params.id as string, 10);

  if (!(await canAccessFile(fileId, userId))) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  const [file] = await db
    .select()
    .from(filesTable)
    .where(eq(filesTable.id, fileId));

  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  // Walk up the parent chain to find root (max 20 hops)
  let rootId = fileId;
  let current = file;
  for (let i = 0; i < 20; i++) {
    if (!current.parentFileId) break;
    const [parent] = await db
      .select()
      .from(filesTable)
      .where(eq(filesTable.id, current.parentFileId));
    if (!parent) break;
    rootId = parent.id;
    current = parent;
  }

  // Fetch all versions in the chain using recursive CTE
  const rows = await db.execute(sql`
    WITH RECURSIVE chain AS (
      SELECT id, user_id, original_name, display_name, version_label, parent_file_id, created_at, size_bytes, mime_type
      FROM files
      WHERE id = ${rootId}
      UNION ALL
      SELECT f.id, f.user_id, f.original_name, f.display_name, f.version_label, f.parent_file_id, f.created_at, f.size_bytes, f.mime_type
      FROM files f
      INNER JOIN chain c ON f.parent_file_id = c.id
    )
    SELECT * FROM chain ORDER BY created_at ASC
  `);

  // Per-node authorization: only include rows the user actually owns OR has an
  // explicit direct share for. This prevents a share recipient from seeing chain
  // nodes they were never granted access to.
  const allChainIds = (rows.rows ?? []).map((r: any) => Number(r.id));

  let authorizedIdSet: Set<number>;
  if (allChainIds.length === 0) {
    authorizedIdSet = new Set();
  } else {
    // Fetch explicit share records for this user across all chain nodes
    const shareRows = await db
      .select({ fileId: fileSharesTable.fileId })
      .from(fileSharesTable)
      .where(
        and(
          eq(fileSharesTable.sharedWithUserId, userId),
          sql`${fileSharesTable.fileId} = ANY(${allChainIds})`
        )
      );
    const sharedIds = new Set(shareRows.map((r) => r.fileId));

    // Also check team membership for team-owned files
    const teamMembershipRows = await db
      .select({ teamId: teamMembershipsTable.teamId })
      .from(teamMembershipsTable)
      .where(eq(teamMembershipsTable.userId, userId));
    const userTeamIds = new Set(teamMembershipRows.map((r) => r.teamId));

    authorizedIdSet = new Set(
      (rows.rows ?? [])
        .filter((r: any) => {
          // Owner of this specific node
          if (Number(r.user_id) === userId) return true;
          // Has explicit direct share
          if (sharedIds.has(Number(r.id))) return true;
          return false;
        })
        .map((r: any) => Number(r.id))
    );

    // If user is owner of the fileId they requested, they see the whole chain
    // (all chain nodes inherit from the same root they own)
    if (file.userId === userId || (file.teamId != null && userTeamIds.has(file.teamId))) {
      authorizedIdSet = new Set(allChainIds);
    }
  }

  const filteredRows = (rows.rows ?? []).filter((r: any) => authorizedIdSet.has(Number(r.id)));
  res.json(filteredRows);
});

// POST /api/files/:id/set-parent — mark this file as a version of another
router.post("/files/:id/set-parent", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const fileId = parseInt(req.params.id as string, 10);
  const { parentFileId, versionLabel } = req.body as { parentFileId?: number | null; versionLabel?: string | null };

  const [file] = await db
    .select({ id: filesTable.id })
    .from(filesTable)
    .where(and(eq(filesTable.id, fileId), eq(filesTable.userId, userId)));

  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  if (parentFileId !== undefined && parentFileId !== null) {
    const [parent] = await db
      .select({ id: filesTable.id })
      .from(filesTable)
      .where(and(eq(filesTable.id, parentFileId), eq(filesTable.userId, userId)));
    if (!parent) {
      res.status(404).json({ error: "Parent file not found" });
      return;
    }
    if (parentFileId === fileId) {
      res.status(400).json({ error: "A file cannot be its own parent" });
      return;
    }

    // Walk the ancestor chain of the proposed parent to detect cycles.
    // A cycle (A → B → A) would break traversal queries indefinitely.
    const MAX_CHAIN_DEPTH = 100;
    let ancestorId: number | null = parentFileId;
    for (let depth = 0; depth < MAX_CHAIN_DEPTH && ancestorId !== null; depth++) {
      const [ancestor] = await db
        .select({ parentFileId: filesTable.parentFileId })
        .from(filesTable)
        .where(eq(filesTable.id, ancestorId));
      if (!ancestor) break;
      if (ancestor.parentFileId === fileId) {
        res.status(400).json({ error: "Setting this parent would create a version cycle" });
        return;
      }
      ancestorId = ancestor.parentFileId;
    }
  }

  await db
    .update(filesTable)
    .set({
      parentFileId: parentFileId ?? null,
      versionLabel: versionLabel ?? null,
    })
    .where(eq(filesTable.id, fileId));

  const [updated] = await db.select().from(filesTable).where(eq(filesTable.id, fileId));
  res.json(updated);
});

// POST /api/files/:id/restore/:versionId — restore a historical version
// Creates a new file record that is a copy of the target version, extending the chain.
router.post("/files/:id/restore/:versionId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const fileId = parseInt(req.params.id as string, 10);
  const versionId = parseInt(req.params.versionId as string, 10);

  // Must own the current file
  if (!(await ownsFile(fileId, userId))) {
    res.status(403).json({ error: "You can only restore versions of your own files" });
    return;
  }

  // Verify versionId is in the same chain as fileId (strict chain membership check)
  const chainIds = await getChainIds(fileId);
  if (!chainIds.has(versionId)) {
    res.status(400).json({ error: "Version does not belong to the same version chain" });
    return;
  }

  const [versionFile] = await db
    .select()
    .from(filesTable)
    .where(eq(filesTable.id, versionId));

  if (!versionFile) {
    res.status(404).json({ error: "Version not found" });
    return;
  }

  // Create a new file record that points to the same physical file but as a new restore point
  // The new file's parentFileId = fileId (the current head of this chain)
  const UPLOADS_DIR = path.join(process.cwd(), "uploads");
  const ext = path.extname(versionFile.originalName) || ".pdf";
  const newStoredName = `${randomUUID()}${ext}`;
  const newFilePath = path.join(UPLOADS_DIR, newStoredName);

  // Copy the physical file
  try {
    fs.copyFileSync(versionFile.filePath, newFilePath);
  } catch {
    res.status(500).json({ error: "Failed to copy version file" });
    return;
  }

  const restoredLabel = versionFile.versionLabel
    ? `Restored: ${versionFile.versionLabel}`
    : `Restored v${versionId}`;

  const [newFile] = await db.insert(filesTable).values({
    userId,
    originalName: versionFile.originalName,
    storedName: newStoredName,
    mimeType: versionFile.mimeType,
    sizeBytes: versionFile.sizeBytes,
    filePath: newFilePath,
    parentFileId: fileId,
    versionLabel: restoredLabel,
  }).returning();

  res.status(201).json(newFile);
});

export default router;
