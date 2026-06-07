import { Router, type IRouter } from "express";
import { db, fileSharesTable, filesTable, usersTable, fileCommentsTable } from "@workspace/db";
import { eq, and, isNull, isNotNull } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { randomUUID } from "crypto";
import bcrypt from "bcrypt";
import fs from "fs";
import { sql } from "drizzle-orm";
const router: IRouter = Router();

/**
 * Delete public share rows that expired more than 30 days ago.
 * Optionally scoped to a single file when fileId is provided.
 * Returns the number of rows deleted.
 */
async function cleanupExpiredShares(fileId?: number): Promise<number> {
  const conditions = [
    isNotNull(fileSharesTable.expiresAt),
    sql`${fileSharesTable.expiresAt} < NOW() - INTERVAL '30 days'`,
  ];
  if (fileId !== undefined) {
    conditions.push(eq(fileSharesTable.fileId, fileId));
  }

  const deleted = await db
    .delete(fileSharesTable)
    .where(and(...conditions))
    .returning({ id: fileSharesTable.id });

  return deleted.length;
}

// GET /files/shared-with-me — MUST be before /files/:id routes
router.get("/files/shared-with-me", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  const rows = await db
    .select({
      shareId: fileSharesTable.id,
      shareToken: fileSharesTable.shareToken,
      file: filesTable,
      ownerName: usersTable.name,
      ownerEmail: usersTable.email,
      seenAt: fileSharesTable.seenAt,
    })
    .from(fileSharesTable)
    .innerJoin(filesTable, eq(fileSharesTable.fileId, filesTable.id))
    .innerJoin(usersTable, eq(fileSharesTable.ownerId, usersTable.id))
    .where(eq(fileSharesTable.sharedWithUserId, userId));

  const items = rows.map((r) => ({
    shareId: r.shareId,
    shareToken: r.shareToken,
    file: r.file,
    ownerName: r.ownerName,
    ownerEmail: r.ownerEmail,
    isNew: r.seenAt === null,
  }));

  const newCount = items.filter((i) => i.isNew).length;

  res.json({ items, newCount });
});

// POST /files/shared-with-me/mark-seen — MUST be before /files/:id routes
router.post("/files/shared-with-me/mark-seen", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  const result = await db
    .update(fileSharesTable)
    .set({ seenAt: sql`NOW()` })
    .where(
      and(
        eq(fileSharesTable.sharedWithUserId, userId),
        isNull(fileSharesTable.seenAt)
      )
    )
    .returning({ id: fileSharesTable.id });

  res.json({ marked: result.length });
});

// GET /files/:id/shares
router.get("/files/:id/shares", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const fileId = parseInt(rawId, 10);

  const [file] = await db.select().from(filesTable).where(
    and(eq(filesTable.id, fileId), eq(filesTable.userId, session.userId))
  );
  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  // Lazy-delete sweep: remove public share rows for this file that expired > 30 days ago
  const deleted = await cleanupExpiredShares(fileId);
  if (deleted > 0) {
    req.log.info({ fileId, deleted }, "Cleaned up expired share rows");
  }

  const shares = await db
    .select({
      id: fileSharesTable.id,
      fileId: fileSharesTable.fileId,
      ownerId: fileSharesTable.ownerId,
      shareToken: fileSharesTable.shareToken,
      hasPassword: fileSharesTable.passwordHash,
      sharedWithUserId: fileSharesTable.sharedWithUserId,
      sharedWithUserEmail: usersTable.email,
      expiresAt: fileSharesTable.expiresAt,
      createdAt: fileSharesTable.createdAt,
      commentsVisible: fileSharesTable.commentsVisible,
    })
    .from(fileSharesTable)
    .leftJoin(usersTable, eq(fileSharesTable.sharedWithUserId, usersTable.id))
    .where(eq(fileSharesTable.fileId, fileId));

  const publicShare = shares.find((s) => !s.sharedWithUserId);

  res.json({
    shareToken: publicShare?.shareToken ?? null,
    hasPassword: !!publicShare?.hasPassword,
    expiresAt: publicShare?.expiresAt ?? null,
    commentsVisible: publicShare?.commentsVisible ?? false,
    shares: shares.map((s) => ({
      id: s.id,
      fileId: s.fileId,
      ownerId: s.ownerId,
      shareToken: s.shareToken,
      hasPassword: !!s.hasPassword,
      sharedWithUserId: s.sharedWithUserId ?? null,
      sharedWithUserEmail: s.sharedWithUserEmail ?? null,
      expiresAt: s.expiresAt ?? null,
      createdAt: s.createdAt,
      commentsVisible: s.commentsVisible ?? false,
    })),
  });
});

// POST /files/:id/shares — Create or update share
router.post("/files/:id/shares", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const rawId2 = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const fileId = parseInt(rawId2, 10);
  const { password, sharedWithEmail, expiresAt, commentsVisible } = req.body as {
    password?: string | null;
    sharedWithEmail?: string | null;
    expiresAt?: string | null;
    commentsVisible?: boolean;
  };

  const [file] = await db.select().from(filesTable).where(
    and(eq(filesTable.id, fileId), eq(filesTable.userId, session.userId))
  );
  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  // Handle direct user sharing
  if (sharedWithEmail) {
    const [targetUser] = await db.select().from(usersTable).where(eq(usersTable.email, sharedWithEmail));
    if (!targetUser) {
      res.status(404).json({ error: "User not found with that email" });
      return;
    }
    if (targetUser.id === session.userId) {
      res.status(400).json({ error: "Cannot share with yourself" });
      return;
    }

    // Check if already shared with this user
    const [existing] = await db.select().from(fileSharesTable).where(
      and(
        eq(fileSharesTable.fileId, fileId),
        eq(fileSharesTable.sharedWithUserId, targetUser.id)
      )
    );

    if (!existing) {
      await db.insert(fileSharesTable).values({
        fileId,
        ownerId: session.userId,
        shareToken: randomUUID(),
        sharedWithUserId: targetUser.id,
      });
    }
  } else {
    // Handle public link share (create or update password)
    // Query specifically for the public share row (no sharedWithUserId)
    const [existingPublic] = await db.select().from(fileSharesTable).where(
      and(
        eq(fileSharesTable.fileId, fileId),
        eq(fileSharesTable.ownerId, session.userId),
        isNull(fileSharesTable.sharedWithUserId)
      )
    );

    // Only compute/update the password when the field was explicitly provided in the request.
    // Omitting "password" (e.g. plain {} payload for Copy Link) means "don't change existing password".
    const passwordFieldProvided = Object.prototype.hasOwnProperty.call(req.body, "password");
    let resolvedPasswordHash: string | null | undefined;
    if (passwordFieldProvided) {
      resolvedPasswordHash = password ? await bcrypt.hash(password, 10) : null;
    }

    const expiresAtFieldProvided = Object.prototype.hasOwnProperty.call(req.body, "expiresAt");
    let resolvedExpiresAt: Date | null | undefined;
    if (expiresAtFieldProvided) {
      if (expiresAt === null || expiresAt === undefined) {
        resolvedExpiresAt = null;
      } else {
        if (typeof expiresAt !== "string") {
          res.status(400).json({ error: "expiresAt must be an ISO 8601 date string" });
          return;
        }
        const parsed = new Date(expiresAt);
        if (isNaN(parsed.getTime())) {
          res.status(400).json({ error: "expiresAt is not a valid date" });
          return;
        }
        if (parsed <= new Date()) {
          res.status(400).json({ error: "expiresAt must be in the future" });
          return;
        }
        resolvedExpiresAt = parsed;
      }
    }

    const commentsVisibleFieldProvided = Object.prototype.hasOwnProperty.call(req.body, "commentsVisible");

    if (existingPublic) {
      const updateFields: Record<string, unknown> = {};
      if (resolvedPasswordHash !== undefined) updateFields.passwordHash = resolvedPasswordHash;
      if (resolvedExpiresAt !== undefined) updateFields.expiresAt = resolvedExpiresAt;
      if (commentsVisibleFieldProvided && typeof commentsVisible === "boolean") updateFields.commentsVisible = commentsVisible;

      // Token reuse guard: if the existing share row is already expired, rotate the token
      // so that anyone holding the old URL cannot gain access again with the same token.
      const isCurrentlyExpired =
        existingPublic.expiresAt !== null &&
        existingPublic.expiresAt !== undefined &&
        existingPublic.expiresAt < new Date();
      if (isCurrentlyExpired) {
        updateFields.shareToken = randomUUID();
        req.log.info({ shareId: existingPublic.id, fileId }, "Rotating share token for previously expired share");
      }

      if (Object.keys(updateFields).length > 0) {
        await db.update(fileSharesTable)
          .set(updateFields)
          .where(eq(fileSharesTable.id, existingPublic.id));
      }
      // If neither password nor expiresAt provided, this is a no-op (e.g. "Copy Share Link")
    } else {
      await db.insert(fileSharesTable).values({
        fileId,
        ownerId: session.userId,
        shareToken: randomUUID(),
        passwordHash: resolvedPasswordHash ?? null,
        expiresAt: resolvedExpiresAt ?? null,
        sharedWithUserId: null,
        commentsVisible: (commentsVisibleFieldProvided && typeof commentsVisible === "boolean") ? commentsVisible : false,
      });
    }
  }

  // Return updated share settings
  const updatedShares = await db
    .select({
      id: fileSharesTable.id,
      fileId: fileSharesTable.fileId,
      ownerId: fileSharesTable.ownerId,
      shareToken: fileSharesTable.shareToken,
      hasPassword: fileSharesTable.passwordHash,
      sharedWithUserId: fileSharesTable.sharedWithUserId,
      sharedWithUserEmail: usersTable.email,
      expiresAt: fileSharesTable.expiresAt,
      createdAt: fileSharesTable.createdAt,
      commentsVisible: fileSharesTable.commentsVisible,
    })
    .from(fileSharesTable)
    .leftJoin(usersTable, eq(fileSharesTable.sharedWithUserId, usersTable.id))
    .where(eq(fileSharesTable.fileId, fileId));

  const publicShare2 = updatedShares.find((s) => !s.sharedWithUserId);

  res.json({
    shareToken: publicShare2?.shareToken ?? null,
    hasPassword: !!publicShare2?.hasPassword,
    expiresAt: publicShare2?.expiresAt ?? null,
    commentsVisible: publicShare2?.commentsVisible ?? false,
    shares: updatedShares.map((s) => ({
      id: s.id,
      fileId: s.fileId,
      ownerId: s.ownerId,
      shareToken: s.shareToken,
      hasPassword: !!s.hasPassword,
      sharedWithUserId: s.sharedWithUserId ?? null,
      sharedWithUserEmail: s.sharedWithUserEmail ?? null,
      expiresAt: s.expiresAt ?? null,
      createdAt: s.createdAt,
      commentsVisible: s.commentsVisible,
    })),
  });
});

// DELETE /files/:id/shares/:shareId
router.delete("/files/:id/shares/:shareId", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const rawId3 = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const rawShareId = Array.isArray(req.params.shareId) ? req.params.shareId[0] : req.params.shareId;
  const fileId = parseInt(rawId3, 10);
  const shareId = parseInt(rawShareId, 10);

  const [file] = await db.select().from(filesTable).where(
    and(eq(filesTable.id, fileId), eq(filesTable.userId, session.userId))
  );
  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  const [deleted] = await db.delete(fileSharesTable).where(
    and(eq(fileSharesTable.id, shareId), eq(fileSharesTable.fileId, fileId))
  ).returning();

  if (!deleted) {
    res.status(404).json({ error: "Share not found" });
    return;
  }

  res.sendStatus(204);
});

// POST /files/shared-with-me/:shareId/mark-seen — Mark a specific share as seen
router.post("/files/shared-with-me/:shareId/mark-seen", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const rawShareId = Array.isArray(req.params.shareId) ? req.params.shareId[0] : req.params.shareId;
  const shareId = parseInt(rawShareId, 10);

  const result = await db
    .update(fileSharesTable)
    .set({ seenAt: sql`NOW()` })
    .where(
      and(
        eq(fileSharesTable.id, shareId),
        eq(fileSharesTable.sharedWithUserId, userId),
        isNull(fileSharesTable.seenAt)
      )
    )
    .returning({ id: fileSharesTable.id });

  if (result.length === 0) {
    const [share] = await db
      .select({ id: fileSharesTable.id })
      .from(fileSharesTable)
      .where(
        and(
          eq(fileSharesTable.id, shareId),
          eq(fileSharesTable.sharedWithUserId, userId)
        )
      );
    if (!share) {
      res.status(404).json({ error: "Share not found or access denied" });
      return;
    }
  }

  res.json({ marked: result.length });
});

// GET /files/shared-with-me/:shareId/download — Authenticated download for a direct user share
router.get("/files/shared-with-me/:shareId/download", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const rawShareId = Array.isArray(req.params.shareId) ? req.params.shareId[0] : req.params.shareId;
  const shareId = parseInt(rawShareId, 10);

  const [share] = await db.select().from(fileSharesTable).where(
    and(
      eq(fileSharesTable.id, shareId),
      eq(fileSharesTable.sharedWithUserId, userId)
    )
  );

  if (!share) {
    res.status(404).json({ error: "Share not found or access denied" });
    return;
  }

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, share.fileId));
  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  if (!fs.existsSync(file.filePath)) {
    res.status(404).json({ error: "File not found on disk" });
    return;
  }

  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file.originalName)}"`);
  res.setHeader("Content-Type", file.mimeType);
  res.sendFile(file.filePath);
});

// GET /share/:token — Public share download (no auth required)
router.get("/share/:token", async (req, res): Promise<void> => {
  const { token } = req.params;
  const password = req.query.password as string | undefined;

  const [share] = await db.select().from(fileSharesTable).where(eq(fileSharesTable.shareToken, token));
  if (!share) {
    res.status(404).json({ error: "Share not found" });
    return;
  }

  // This endpoint is only for public link shares — direct user shares use the authenticated endpoint
  if (share.sharedWithUserId != null) {
    res.status(403).json({ error: "This link is not a public share" });
    return;
  }

  // Check expiry
  if (share.expiresAt && share.expiresAt < new Date()) {
    res.status(410).json({ error: "This link has expired" });
    return;
  }

  // Check password if required
  if (share.passwordHash) {
    if (!password) {
      res.status(401).json({ error: "Password required" });
      return;
    }
    const valid = await bcrypt.compare(password, share.passwordHash);
    if (!valid) {
      res.status(403).json({ error: "Incorrect password" });
      return;
    }
  }

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, share.fileId));
  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  if (!fs.existsSync(file.filePath)) {
    res.status(404).json({ error: "File not found on disk" });
    return;
  }

  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file.originalName)}"`);
  res.setHeader("Content-Type", file.mimeType);
  res.sendFile(file.filePath);
});

// Helper: resolve and validate a public share token (no auth required).
// Returns { share, file } on success, or sends an error response.
async function resolvePublicShare(
  token: string,
  password: string | undefined,
  res: any
): Promise<{ share: typeof fileSharesTable.$inferSelect; file: typeof filesTable.$inferSelect } | null> {
  const [share] = await db.select().from(fileSharesTable).where(eq(fileSharesTable.shareToken, token));
  if (!share || share.sharedWithUserId != null) {
    res.status(404).json({ error: "Share not found" });
    return null;
  }
  if (share.expiresAt && share.expiresAt < new Date()) {
    res.status(410).json({ error: "This link has expired" });
    return null;
  }
  if (share.passwordHash) {
    if (!password) {
      res.status(401).json({ error: "Password required" });
      return null;
    }
    const valid = await bcrypt.compare(password, share.passwordHash);
    if (!valid) {
      res.status(403).json({ error: "Incorrect password" });
      return null;
    }
  }
  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, share.fileId));
  if (!file) {
    res.status(404).json({ error: "File not found" });
    return null;
  }
  return { share, file };
}

// GET /share/:token/info — Public share metadata (no auth required).
// Returns file name, size, and whether comments are visible on this share.
router.get("/share/:token/info", async (req, res): Promise<void> => {
  const { token } = req.params;
  const password = req.query.password as string | undefined;
  const result = await resolvePublicShare(token, password, res);
  if (!result) return;
  const { share, file } = result;
  res.json({
    filename: file.displayName ?? file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    commentsVisible: share.commentsVisible,
    hasPassword: !!share.passwordHash,
    expiresAt: share.expiresAt ?? null,
  });
});

// GET /share/:token/comments — Public share comments (no auth required).
// Only returns comments if commentsVisible=true on the share row.
router.get("/share/:token/comments", async (req, res): Promise<void> => {
  const { token } = req.params;
  const password = req.query.password as string | undefined;
  const result = await resolvePublicShare(token, password, res);
  if (!result) return;
  const { share } = result;
  if (!share.commentsVisible) {
    res.status(403).json({ error: "Comments are not enabled for this share link" });
    return;
  }
  const comments = await db
    .select({
      id: fileCommentsTable.id,
      fileId: fileCommentsTable.fileId,
      body: fileCommentsTable.body,
      parentId: fileCommentsTable.parentId,
      createdAt: fileCommentsTable.createdAt,
      authorName: usersTable.name,
    })
    .from(fileCommentsTable)
    .innerJoin(usersTable, eq(fileCommentsTable.userId, usersTable.id))
    .where(eq(fileCommentsTable.fileId, share.fileId))
    .orderBy(fileCommentsTable.createdAt);
  res.json(comments);
});

export { cleanupExpiredShares };
export default router;
