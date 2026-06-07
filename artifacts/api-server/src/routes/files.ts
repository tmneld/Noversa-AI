import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import archiver from "archiver";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);
import { db, filesTable, teamMembershipsTable, fileSharesTable, annotationsTable, usersTable, foldersTable, teamsTable, orgMembershipsTable } from "@workspace/db";
import { eq, and, or, isNull, inArray, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { hasOrgRole } from "../lib/org-roles";
import { emitAuditEvent } from "../lib/audit";
import { randomUUID } from "crypto";
import { getPdfPageCount, analyzeCompressionLevels, indexFileAsync } from "../lib/pdf-processor";
import { UpdateFileBody } from "@workspace/api-zod";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const stored = `${randomUUID()}${ext}`;
    cb(null, stored);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/bmp",
      "image/tiff",
      "image/x-bmp",
      "image/x-tiff",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("File type not allowed"));
    }
  },
});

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

const router: IRouter = Router();

router.get("/files", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  const files = await db.select().from(filesTable).where(eq(filesTable.userId, userId));

  // Fetch all public share rows for this user's files in one query
  const fileIds = files.map((f) => f.id);
  let shareStatusMap: Map<number, "active" | "expired"> = new Map();

  if (fileIds.length > 0) {
    const publicShares = await db
      .select({
        fileId: fileSharesTable.fileId,
        expiresAt: fileSharesTable.expiresAt,
      })
      .from(fileSharesTable)
      .where(
        and(
          isNull(fileSharesTable.sharedWithUserId),
          sql`${fileSharesTable.fileId} = ANY(ARRAY[${sql.join(fileIds.map((id) => sql`${id}`), sql`, `)}]::int[])`
        )
      );

    const now = new Date();
    for (const share of publicShares) {
      const isActive = !share.expiresAt || share.expiresAt >= now;
      const current = shareStatusMap.get(share.fileId);
      // "active" takes precedence: once an active share is found, keep it regardless of order
      if (current !== "active") {
        shareStatusMap.set(share.fileId, isActive ? "active" : "expired");
      }
    }
  }

  const result = files.map((f) => ({
    ...f,
    publicShareStatus: shareStatusMap.get(f.id) ?? "none",
  }));

  res.json(result);
});

router.post("/files", requireAuth, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  const session = req.session as any;

  const rawTeamId = req.body?.teamId;
  let teamId: number | null = null;
  if (rawTeamId !== undefined && rawTeamId !== null && rawTeamId !== "") {
    const parsed = parseInt(String(rawTeamId), 10);
    if (isNaN(parsed)) {
      res.status(400).json({ error: "Invalid teamId" });
      return;
    }
    const membership = await getTeamMembership(parsed, session.userId);
    if (!membership) {
      res.status(403).json({ error: "Not a member of this team" });
      return;
    }
    const [uploadTeam] = await db.select({ orgId: teamsTable.orgId }).from(teamsTable).where(eq(teamsTable.id, parsed));
    if (uploadTeam?.orgId) {
      const [orgM] = await db.select().from(orgMembershipsTable).where(and(eq(orgMembershipsTable.orgId, uploadTeam.orgId), eq(orgMembershipsTable.userId, session.userId)));
      if (!orgM || !hasOrgRole(orgM.role, "editor")) {
        res.status(403).json({ error: "Insufficient org permissions to upload to this team workspace" });
        return;
      }
    }
    teamId = parsed;
  }

  // Multer (via busboy) sometimes decodes multipart filenames as latin1,
  // turning Arabic/non-ASCII UTF-8 bytes into garbled latin1 characters.
  // Detection: if ANY character has codepoint in the 0x80–0xFF range (latin1 extended)
  // but NOT a proper Unicode character (> 0xFF), the name is garbled — re-decode from latin1.
  const originalName = (() => {
    const raw = req.file!.originalname;
    const isGarbled = [...raw].some((c) => {
      const cp = c.codePointAt(0) ?? 0;
      return cp >= 0x80 && cp <= 0xFF;
    });
    if (isGarbled) {
      try { return Buffer.from(raw, "latin1").toString("utf8"); } catch { /* fall through */ }
    }
    return raw;
  })();

  const [file] = await db.insert(filesTable).values({
    userId: session.userId,
    teamId,
    originalName,
    storedName: req.file.filename,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    filePath: req.file.path,
  }).returning();

  let pageCount: number | null = null;
  if (file.mimeType === "application/pdf") {
    pageCount = await getPdfPageCount(file.filePath);
  }

  // Kick off background full-text indexing (non-blocking)
  indexFileAsync(file.id, file.filePath, file.mimeType);

  const response = { ...file, pageCount };
  res.status(201).json(response);
});

// ── Full-text search across the caller's files (personal + team) ──
router.get("/files/search", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  const rawQ = typeof req.query.q === "string" ? req.query.q : Array.isArray(req.query.q) ? String(req.query.q[0]) : "";
  const q = rawQ.trim();
  if (!q) {
    res.status(400).json({ error: "Query parameter 'q' is required" });
    return;
  }
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "25"), 10) || 25));
  const offset = Math.max(0, parseInt(String(req.query.offset ?? "0"), 10) || 0);

  // Build a list of team IDs the user belongs to (so team file search works)
  const memberships = await db.select({ teamId: teamMembershipsTable.teamId })
    .from(teamMembershipsTable)
    .where(eq(teamMembershipsTable.userId, userId));
  const teamIds = memberships.map((m) => m.teamId);

  // Use websearch_to_tsquery (forgiving — accepts plain words, quoted phrases, etc.)
  // Match on displayName, originalName, and extractedText.
  // Mirror canonical file authz: personal files require team_id IS NULL AND
  // user_id = me; team files require active membership (do NOT fall back to
  // uploader user_id, since a former member's user_id is still on the row).
  const accessClause = teamIds.length > 0
    ? sql`((${filesTable.teamId} IS NULL AND ${filesTable.userId} = ${userId}) OR ${filesTable.teamId} = ANY(${sql.raw(`ARRAY[${teamIds.join(",")}]::int[]`)}))`
    : sql`(${filesTable.teamId} IS NULL AND ${filesTable.userId} = ${userId})`;

  // Build search expression: combine name + extractedText, search in simple config
  const searchableExpr = sql`(
    coalesce(${filesTable.displayName}, '') || ' ' ||
    coalesce(${filesTable.originalName}, '') || ' ' ||
    coalesce(${filesTable.extractedText}, '')
  )`;
  const tsv = sql`to_tsvector('simple', ${searchableExpr})`;
  const tsq = sql`websearch_to_tsquery('simple', ${q})`;

  // Count. node-postgres returns { rows: [...] }; tolerate either shape.
  const countResult = await db.execute(sql`
    SELECT count(*)::int AS total
    FROM ${filesTable}
    WHERE ${accessClause} AND ${tsv} @@ ${tsq}
  `) as any;
  const countRows: any[] = Array.isArray(countResult) ? countResult : (countResult?.rows ?? []);
  const total = (countRows[0]?.total as number | undefined) ?? 0;

  // Fetch matching rows with snippet + rank.
  // Note: we don't alias the table — drizzle renders column refs as "files"."col".
  const rows = await db.execute(sql`
    SELECT
      ${filesTable}.*,
      ts_rank(${tsv}, ${tsq}) AS _rank,
      ts_headline('simple', ${searchableExpr}, ${tsq},
        'StartSel=<mark>, StopSel=</mark>, MaxFragments=2, MaxWords=18, MinWords=6, ShortWord=2, HighlightAll=FALSE'
      ) AS _snippet
    FROM ${filesTable}
    WHERE ${accessClause} AND ${tsv} @@ ${tsq}
    ORDER BY _rank DESC, ${filesTable.createdAt} DESC
    LIMIT ${limit} OFFSET ${offset}
  `) as any;

  // Escape any HTML in the snippet *except* the <mark> tags we added.
  // Strategy: first replace our markers with placeholder tokens, escape, then restore.
  const escapeHtml = (s: string): string =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safeSnippet = (raw: string | null | undefined): string => {
    if (!raw) return "";
    const OPEN = "\u0001MARK_OPEN\u0001";
    const CLOSE = "\u0001MARK_CLOSE\u0001";
    return escapeHtml(raw.replace(/<mark>/g, OPEN).replace(/<\/mark>/g, CLOSE))
      .replace(new RegExp(OPEN, "g"), "<mark>")
      .replace(new RegExp(CLOSE, "g"), "</mark>");
  };

  const dataRows: any[] = Array.isArray(rows) ? rows : (rows?.rows ?? []);

  // Extract bare query terms for page-number detection (drop quotes/operators)
  const queryTerms = q.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) ?? [];

  const findMatchingPage = (text: string | null | undefined): number | null => {
    if (!text || queryTerms.length === 0) return null;
    // pdftotext separates pages with form-feed (\f / \x0c). OCR fallback also
    // joins per-page output with \f when available, otherwise \n.
    const pages = text.split(/\f/);
    if (pages.length <= 1) return null;
    for (let i = 0; i < pages.length; i++) {
      const lc = pages[i].toLowerCase();
      if (queryTerms.some((t) => lc.includes(t))) return i + 1;
    }
    return null;
  };

  const hits = dataRows.map((r: any) => ({
    file: {
      id: r.id,
      userId: r.user_id,
      teamId: r.team_id,
      originalName: r.original_name,
      displayName: r.display_name,
      tags: r.tags ?? [],
      storedName: r.stored_name,
      mimeType: r.mime_type,
      sizeBytes: r.size_bytes,
      filePath: r.file_path,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      indexingStatus: r.indexing_status,
    },
    snippet: safeSnippet(r._snippet),
    rank: typeof r._rank === "number" ? r._rank : parseFloat(r._rank ?? "0"),
    page: findMatchingPage(r.extracted_text),
  }));

  res.json({ query: q, total, hits });
});

// ── Bulk file actions ──────────────────────────────────────────────────────
// Shared helpers used by the bulk endpoints below.
function parseIdsBody(raw: unknown): number[] | null {
  if (!raw || typeof raw !== "object") return null;
  const arr = (raw as { ids?: unknown }).ids;
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const ids: number[] = [];
  for (const v of arr) {
    const n = typeof v === "number" ? v : parseInt(String(v), 10);
    if (!Number.isFinite(n) || n <= 0) return null;
    ids.push(n);
  }
  return ids;
}

async function loadFilesAndTeamIds(ids: number[], userId: number) {
  const rows = await db.select().from(filesTable).where(inArray(filesTable.id, ids));
  const memberships = await db
    .select({ teamId: teamMembershipsTable.teamId, role: teamMembershipsTable.role })
    .from(teamMembershipsTable)
    .where(eq(teamMembershipsTable.userId, userId));
  const teamRole = new Map<number, string>();
  for (const m of memberships) teamRole.set(m.teamId, m.role);
  return { rows, teamRole };
}

function canReadFile(file: typeof filesTable.$inferSelect, userId: number, teamRole: Map<number, string>): boolean {
  if (file.teamId != null) return teamRole.has(file.teamId);
  return file.userId === userId;
}

function canDeleteFile(file: typeof filesTable.$inferSelect, userId: number, teamRole: Map<number, string>): boolean {
  if (file.teamId != null) {
    if (!teamRole.has(file.teamId)) return false;
    return file.userId === userId || teamRole.get(file.teamId) === "lead";
  }
  return file.userId === userId;
}

function parseIdsFromQuery(raw: unknown): number[] | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const ids: number[] = [];
  for (const part of raw.split(",")) {
    const n = parseInt(part.trim(), 10);
    if (!Number.isFinite(n) || n <= 0) return null;
    ids.push(n);
  }
  return ids.length ? ids : null;
}

// Shared handler — POST (JSON body) and GET (?ids=1,2,3) both supported.
// GET is preferred for the browser download flow so the response streams
// straight to disk instead of being buffered in JS memory as a Blob.
async function streamZipHandler(req: any, res: any): Promise<void> {
  const session = req.session as any;
  const userId: number = session.userId;
  const ids = req.method === "GET"
    ? parseIdsFromQuery((req.query as Record<string, unknown>).ids)
    : parseIdsBody(req.body);
  if (!ids) {
    res.status(400).json({ error: "ids must be a non-empty array of positive integers" });
    return;
  }

  const { rows, teamRole } = await loadFilesAndTeamIds(ids, userId);
  const accessible = rows.filter((f) => canReadFile(f, userId, teamRole) && fs.existsSync(f.filePath));
  if (accessible.length === 0) {
    res.status(403).json({ error: "No accessible files in selection" });
    return;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const zipName = `files-${stamp}.zip`;
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${zipName}"`);
  // Hint to the proxy / client that this is a stream of unknown total size.
  res.setHeader("Cache-Control", "no-store");

  const archive = archiver("zip", { zlib: { level: 6 } });
  archive.on("warning", (err: Error & { code?: string }) => {
    if (err.code !== "ENOENT") req.log.warn({ err }, "ZIP archive warning");
  });
  archive.on("error", (err: Error) => {
    req.log.error({ err }, "ZIP archive error");
    try { res.destroy(err); } catch { /* socket may already be closed */ }
  });
  archive.pipe(res);

  for (const f of accessible) {
    // Prefix id so two files named "scan.pdf" don't collide.
    const display = f.displayName ?? f.originalName;
    const safeName = display.replace(/[\\/]/g, "_");
    archive.file(f.filePath, { name: `${f.id}-${safeName}` });
  }
  req.log.info({ userId, requested: ids.length, included: accessible.length }, "Streaming ZIP");
  await archive.finalize();
}

router.post("/files/zip", requireAuth, streamZipHandler);
router.get("/files/zip", requireAuth, streamZipHandler);

// POST /files/bulk-delete — delete every id the caller is allowed to delete.
router.post("/files/bulk-delete", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const ids = parseIdsBody(req.body);
  if (!ids) {
    res.status(400).json({ error: "ids must be a non-empty array of positive integers" });
    return;
  }

  const { rows, teamRole } = await loadFilesAndTeamIds(ids, userId);
  const requested = new Set(ids);
  const foundIds = new Set(rows.map((r) => r.id));
  const failed: number[] = [...requested].filter((id) => !foundIds.has(id));

  const teamOrgIds = new Map<number, number>();
  for (const f of rows) {
    if (f.teamId && !teamOrgIds.has(f.teamId)) {
      const [t] = await db.select({ orgId: teamsTable.orgId }).from(teamsTable).where(eq(teamsTable.id, f.teamId));
      if (t?.orgId) teamOrgIds.set(f.teamId, t.orgId);
    }
  }
  const orgRoleCache = new Map<number, string>();
  for (const orgId of new Set(teamOrgIds.values())) {
    const [orgM] = await db.select({ role: orgMembershipsTable.role }).from(orgMembershipsTable).where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, userId)));
    if (orgM) orgRoleCache.set(orgId, orgM.role);
  }

  const deletable = rows.filter((f) => {
    if (f.teamId) {
      const orgId = teamOrgIds.get(f.teamId);
      const orgRole = orgId ? orgRoleCache.get(orgId) : undefined;
      if (orgId && (!orgRole || !hasOrgRole(orgRole, "editor"))) { failed.push(f.id); return false; }
    }
    if (canDeleteFile(f, userId, teamRole)) return true;
    failed.push(f.id);
    return false;
  });

  if (deletable.length > 0) {
    const delIds = deletable.map((f) => f.id);
    await db.delete(filesTable).where(inArray(filesTable.id, delIds));
    for (const f of deletable) {
      try { if (fs.existsSync(f.filePath)) fs.unlinkSync(f.filePath); }
      catch (err) { req.log.warn({ err, fileId: f.id }, "Failed to unlink file from disk"); }
      if (f.teamId) {
        const [bkTeam] = await db.select({ orgId: teamsTable.orgId }).from(teamsTable).where(eq(teamsTable.id, f.teamId));
        if (bkTeam?.orgId) {
          const [actor] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
          void emitAuditEvent({ orgId: bkTeam.orgId, actorUserId: userId, actorName: actor?.name ?? "Unknown", action: "file.delete", targetType: "file", targetId: f.id, targetName: f.originalName });
        }
      }
    }
  }

  req.log.info({ userId, requested: ids.length, deleted: deletable.length, failed: failed.length }, "Bulk delete");
  res.json({ deleted: deletable.length, failed });
});

// POST /files/bulk-update — apply tag operations to every id the caller owns.
// Only personal-owner files can be bulk-edited here (mirrors PATCH /files/:id).
router.post("/files/bulk-update", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;
  const ids = parseIdsBody(req.body);
  if (!ids) {
    res.status(400).json({ error: "ids must be a non-empty array of positive integers" });
    return;
  }

  const body = req.body as { addTags?: unknown; removeTags?: unknown; setTags?: unknown };
  const cleanTagList = (v: unknown): string[] | null => {
    if (v === undefined) return null;
    if (!Array.isArray(v)) return null;
    const out: string[] = [];
    for (const t of v) {
      if (typeof t !== "string") return null;
      const trimmed = t.trim().toLowerCase().replace(/\s+/g, "-");
      if (trimmed) out.push(trimmed);
    }
    return out;
  };
  const addTags = cleanTagList(body.addTags);
  const removeTags = cleanTagList(body.removeTags);
  const setTags = cleanTagList(body.setTags);
  if (addTags === null && removeTags === null && setTags === null) {
    res.status(400).json({ error: "Provide at least one of addTags, removeTags, setTags" });
    return;
  }

  // Only operate on files the caller owns (single-file PATCH uses same rule).
  const rows = await db.select().from(filesTable).where(
    and(inArray(filesTable.id, ids), eq(filesTable.userId, userId)),
  );
  const found = new Set(rows.map((r) => r.id));
  const failed = ids.filter((id) => !found.has(id));

  let updated = 0;
  for (const f of rows) {
    let next: string[];
    if (setTags !== null) {
      next = Array.from(new Set(setTags));
    } else {
      next = [...(f.tags ?? [])];
      if (addTags) {
        const existing = new Set(next);
        for (const t of addTags) if (!existing.has(t)) next.push(t);
      }
      if (removeTags && removeTags.length > 0) {
        const drop = new Set(removeTags);
        next = next.filter((t) => !drop.has(t));
      }
    }
    if (JSON.stringify(next) === JSON.stringify(f.tags ?? [])) continue;
    await db.update(filesTable).set({ tags: next }).where(eq(filesTable.id, f.id));
    updated++;
  }

  req.log.info({ userId, requested: ids.length, updated, failed: failed.length }, "Bulk update");
  res.json({ updated, failed });
});

// ── Re-index files (per-user by default, all files for admins with ?all=1) ──
// Acts as the corpus backfill mechanism: admins can trigger a full-system
// reindex of every file with missing/failed indexing state, including legacy
// uploads from before the OCR pipeline existed.
router.post("/files/reindex", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const userId: number = session.userId;

  // Look up the caller's role for admin-scoped backfill.
  const [me] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId));
  const isAdmin = me?.role === "admin";
  const wantAll = isAdmin && (req.query["all"] === "1" || req.query["all"] === "true");

  // Optional `?status=` filter — defaults to "needs work" (null/pending/failed).
  // Admins may also pass `?status=all` to reindex completed files (e.g. after a
  // pipeline change).
  const statusFilter = String(req.query["status"] ?? "");
  const reindexAll = isAdmin && statusFilter === "all";

  const needsIndexing = or(
    isNull(filesTable.indexingStatus),
    eq(filesTable.indexingStatus, "pending"),
    eq(filesTable.indexingStatus, "failed"),
  );

  const whereClauses = [
    wantAll ? undefined : eq(filesTable.userId, userId),
    reindexAll ? undefined : needsIndexing,
  ].filter(Boolean) as any[];

  const candidates = await db.select({
    id: filesTable.id,
    filePath: filesTable.filePath,
    mimeType: filesTable.mimeType,
  }).from(filesTable).where(whereClauses.length ? and(...whereClauses) : undefined);

  for (const c of candidates) {
    indexFileAsync(c.id, c.filePath, c.mimeType);
  }

  req.log.info({ userId, isAdmin, scope: wantAll ? "all" : "self", count: candidates.length }, "Backfill queued");
  res.json({ queued: candidates.length, scope: wantAll ? "all" : "self" });
});

router.get("/files/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));

  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  if (file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    if (!membership) {
      res.status(404).json({ error: "File not found" });
      return;
    }
  } else if (file.userId !== session.userId) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  res.json(file);
});

router.patch("/files/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const parsed = UpdateFileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const [existing] = await db.select().from(filesTable).where(
    and(eq(filesTable.id, id), eq(filesTable.userId, session.userId))
  );
  if (!existing) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  const updates: Partial<typeof filesTable.$inferInsert> = {};
  if (parsed.data.displayName !== undefined) {
    updates.displayName = parsed.data.displayName;
  }
  if (parsed.data.tags !== undefined) {
    updates.tags = parsed.data.tags;
  }
  if (parsed.data.folderId !== undefined) {
    if (parsed.data.folderId === null) {
      updates.folderId = null;
    } else {
      const fid = Number(parsed.data.folderId);
      const [folder] = await db
        .select()
        .from(foldersTable)
        .where(and(eq(foldersTable.id, fid), eq(foldersTable.userId, session.userId)));
      if (!folder) {
        res.status(400).json({ error: "Invalid folderId" });
        return;
      }
      updates.folderId = fid;
    }
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db.update(filesTable)
    .set(updates)
    .where(and(eq(filesTable.id, id), eq(filesTable.userId, session.userId)))
    .returning();

  res.json(updated);
});

router.delete("/files/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));

  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  if (file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    const isUploaderOrLead =
      file.userId === session.userId || membership?.role === "lead";
    if (!membership || !isUploaderOrLead) {
      res.status(403).json({ error: "Only the uploader or a team lead can delete team files" });
      return;
    }
    const [delTeam2] = await db.select({ orgId: teamsTable.orgId }).from(teamsTable).where(eq(teamsTable.id, file.teamId));
    if (delTeam2?.orgId) {
      const [orgM2] = await db.select().from(orgMembershipsTable).where(and(eq(orgMembershipsTable.orgId, delTeam2.orgId), eq(orgMembershipsTable.userId, session.userId)));
      if (!orgM2 || !hasOrgRole(orgM2.role, "editor")) {
        res.status(403).json({ error: "Insufficient org permissions to delete this team file" });
        return;
      }
    }
  } else if (file.userId !== session.userId) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  await db.delete(filesTable).where(eq(filesTable.id, id));

  if (fs.existsSync(file.filePath)) {
    fs.unlinkSync(file.filePath);
  }

  if (file.teamId) {
    const [delTeam] = await db.select({ orgId: teamsTable.orgId }).from(teamsTable).where(eq(teamsTable.id, file.teamId));
    if (delTeam?.orgId) {
      const [actor] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, session.userId));
      void emitAuditEvent({ orgId: delTeam.orgId, actorUserId: session.userId, actorName: actor?.name ?? "Unknown", action: "file.delete", targetType: "file", targetId: file.id, targetName: file.originalName });
    }
  }

  res.sendStatus(204);
});

router.get("/files/:id/annotations", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));
  if (!file) { res.status(404).json({ error: "File not found" }); return; }

  const isOwner = file.userId === session.userId;
  let isTeamMember = false;
  if (!isOwner && file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    isTeamMember = membership !== null;
  }
  if (!isOwner && !isTeamMember) { res.status(403).json({ error: "Access denied" }); return; }

  const annotations = await db
    .select()
    .from(annotationsTable)
    .where(eq(annotationsTable.fileId, id));

  res.json(annotations);
});

router.post("/files/:id/annotations", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));
  if (!file) { res.status(404).json({ error: "File not found" }); return; }

  const isOwner = file.userId === session.userId;
  let isTeamMember = false;
  if (!isOwner && file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    isTeamMember = membership !== null;
  }
  if (!isOwner && !isTeamMember) { res.status(403).json({ error: "Access denied" }); return; }

  const { type, content, color, pageNumber, quote } = req.body;

  if (!type || !["highlight", "sticky_note"].includes(type)) {
    res.status(400).json({ error: "type must be 'highlight' or 'sticky_note'" });
    return;
  }
  if (!content || typeof content !== "string" || !content.trim()) {
    res.status(400).json({ error: "content is required and cannot be blank" });
    return;
  }

  const VALID_COLORS = ["yellow", "green", "blue", "red", "orange", "purple"];
  const resolvedColor = VALID_COLORS.includes(color) ? color : "yellow";

  let resolvedPage: number | null = null;
  if (pageNumber !== undefined && pageNumber !== null && pageNumber !== "") {
    const parsed = parseInt(String(pageNumber), 10);
    if (isNaN(parsed) || parsed < 1) {
      res.status(400).json({ error: "pageNumber must be a positive integer" });
      return;
    }
    resolvedPage = parsed;
  }

  const resolvedQuote = quote && typeof quote === "string" && quote.trim() ? quote.trim() : null;

  const [annotation] = await db.insert(annotationsTable).values({
    fileId: id,
    userId: session.userId,
    type,
    content: content.trim(),
    color: resolvedColor,
    pageNumber: resolvedPage,
    quote: resolvedQuote,
  }).returning();

  res.status(201).json(annotation);
});

router.patch("/annotations/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const annotationId = parseIntParam(req.params.id);

  const [annotation] = await db.select().from(annotationsTable).where(eq(annotationsTable.id, annotationId));
  if (!annotation) { res.status(404).json({ error: "Annotation not found" }); return; }
  if (annotation.userId !== session.userId) { res.status(403).json({ error: "Access denied" }); return; }

  const { content, color, pageNumber, quote } = req.body;
  const VALID_COLORS = ["yellow", "green", "blue", "red", "orange", "purple"];
  const updates: Partial<typeof annotationsTable.$inferInsert> = { updatedAt: new Date() };

  if (content !== undefined) {
    const trimmed = typeof content === "string" ? content.trim() : "";
    if (!trimmed) {
      res.status(400).json({ error: "content cannot be blank" });
      return;
    }
    updates.content = trimmed;
  }
  if (color !== undefined) {
    updates.color = VALID_COLORS.includes(color) ? color : "yellow";
  }
  if (pageNumber !== undefined) {
    if (pageNumber === null) {
      updates.pageNumber = null;
    } else {
      const parsed = parseInt(String(pageNumber), 10);
      if (isNaN(parsed) || parsed < 1) {
        res.status(400).json({ error: "pageNumber must be a positive integer" });
        return;
      }
      updates.pageNumber = parsed;
    }
  }
  if (quote !== undefined) {
    updates.quote = quote !== null && typeof quote === "string" && quote.trim() ? quote.trim() : null;
  }

  if (Object.keys(updates).length <= 1) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db.update(annotationsTable)
    .set(updates)
    .where(eq(annotationsTable.id, annotationId))
    .returning();

  res.json(updated);
});

router.delete("/annotations/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const annotationId = parseIntParam(req.params.id);

  const [annotation] = await db.select().from(annotationsTable).where(eq(annotationsTable.id, annotationId));
  if (!annotation) { res.status(404).json({ error: "Annotation not found" }); return; }
  if (annotation.userId !== session.userId) { res.status(403).json({ error: "Access denied" }); return; }

  await db.delete(annotationsTable).where(eq(annotationsTable.id, annotationId));
  res.sendStatus(204);
});

router.post("/files/:id/analyze-compression", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));
  if (!file) { res.status(404).json({ error: "File not found" }); return; }

  const isOwner = file.userId === session.userId;
  let isTeamMember = false;
  if (!isOwner && file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    isTeamMember = membership !== null;
  }
  if (!isOwner && !isTeamMember) { res.status(403).json({ error: "Access denied" }); return; }
  if (file.mimeType !== "application/pdf") { res.status(400).json({ error: "File must be a PDF" }); return; }

  const estimates = await analyzeCompressionLevels(file.filePath, file.id);
  res.json({
    fileId: file.id,
    sizeBytes: file.sizeBytes,
    light: estimates.light,
    balanced: estimates.balanced,
    maximum: estimates.maximum,
  });
});

// ── Thumbnail endpoint ─────────────────────────────────────────────────────
// GET /api/files/:id/thumbnail?page=1
// Returns a JPEG thumbnail of the first (or requested) page of a PDF,
// or a resized version of an image file. Results are cached to disk.
const THUMB_DIR = path.join(UPLOADS_DIR, "thumbnails");

function ensureThumbDir() {
  if (!fs.existsSync(THUMB_DIR)) fs.mkdirSync(THUMB_DIR, { recursive: true });
}

router.get("/files/:id/thumbnail", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));
  if (!file) { res.status(404).json({ error: "File not found" }); return; }

  if (file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    if (!membership) { res.status(404).json({ error: "File not found" }); return; }
  } else if (file.userId !== session.userId) {
    res.status(404).json({ error: "File not found" }); return;
  }

  if (!fs.existsSync(file.filePath)) {
    res.status(404).json({ error: "File not found on disk" }); return;
  }

  const isPdf = file.mimeType === "application/pdf";
  const isImg = file.mimeType.startsWith("image/");

  if (!isPdf && !isImg) {
    res.status(415).json({ error: "Thumbnail not available for this file type" }); return;
  }

  ensureThumbDir();
  const thumbPath = path.join(THUMB_DIR, `${file.id}-p${page}.jpg`);

  if (!fs.existsSync(thumbPath)) {
    try {
      if (isPdf) {
        const prefix = path.join(THUMB_DIR, `${file.id}-p${page}`);
        await execFileAsync("pdftoppm", [
          "-jpeg", "-r", "96",
          "-f", String(page), "-l", String(page),
          file.filePath, prefix,
        ]);
        // pdftoppm appends page number (zero-padded) to the prefix
        const candidates = fs.readdirSync(THUMB_DIR)
          .filter((n) => n.startsWith(path.basename(prefix)) && n.endsWith(".jpg"))
          .map((n) => path.join(THUMB_DIR, n));
        if (candidates.length === 0) throw new Error("pdftoppm produced no output");
        fs.renameSync(candidates[0], thumbPath);
      } else {
        // Image: resize to max 300px on the longest side, maintain aspect ratio
        await execFileAsync("convert", [
          "-thumbnail", "300x300>",
          file.filePath,
          thumbPath,
        ]);
      }
    } catch (err) {
      req.log.warn({ err, fileId: id }, "Thumbnail generation failed");
      res.status(500).json({ error: "Thumbnail generation failed" }); return;
    }
  }

  if (!fs.existsSync(thumbPath)) {
    res.status(500).json({ error: "Thumbnail not available" }); return;
  }

  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", "public, max-age=86400, immutable");
  res.sendFile(thumbPath);
});

router.get("/files/:id/download", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const id = parseIntParam(req.params.id);

  const [file] = await db.select().from(filesTable).where(eq(filesTable.id, id));

  if (!file) {
    res.status(404).json({ error: "File not found" });
    return;
  }

  if (file.teamId) {
    const membership = await getTeamMembership(file.teamId, session.userId);
    if (!membership) {
      res.status(404).json({ error: "File not found" });
      return;
    }
  } else if (file.userId !== session.userId) {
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

export default router;
