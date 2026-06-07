import { Router, type IRouter } from "express";
import {
  db,
  filesTable,
  jobsTable,
  conversations,
  teamMembershipsTable,
  orgMembershipsTable,
  teamsTable,
  usersTable,
} from "@workspace/db";
import { eq, and, inArray, gte } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const router: IRouter = Router();

function parseIntParam(raw: string | string[]): number {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(s, 10);
}

async function getOrgMembership(orgId: number, userId: number) {
  const [m] = await db
    .select()
    .from(orgMembershipsTable)
    .where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, userId)));
  return m ?? null;
}

async function getTeamMembership(teamId: number, userId: number) {
  const [m] = await db
    .select()
    .from(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId)));
  return m ?? null;
}

router.get("/dashboard/me", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const [files, jobs] = await Promise.all([
    db.select().from(filesTable).where(eq(filesTable.userId, userId)),
    db.select().from(jobsTable).where(eq(jobsTable.userId, userId)),
  ]);

  const fileCount = files.length;
  const storageBytesUsed = files.reduce((sum, f) => sum + (f.sizeBytes ?? 0), 0);

  const jobsByStatus: Record<string, number> = { completed: 0, failed: 0, processing: 0, queued: 0 };
  const toolCounts: Record<string, number> = {};
  for (const j of jobs) {
    if (j.status in jobsByStatus) jobsByStatus[j.status]++;
    toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
  }

  const toolUsage = Object.entries(toolCounts)
    .map(([toolId, count]) => ({ toolId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const recentFiles = [...files]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)
    .map((f) => ({ type: "file" as const, name: f.displayName ?? f.originalName, createdAt: f.createdAt.toISOString() }));

  const recentJobs = [...jobs]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)
    .map((j) => ({ type: "job" as const, name: j.toolId, status: j.status, createdAt: j.createdAt.toISOString() }));

  const recentActivity = [...recentFiles, ...recentJobs]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  res.json({ fileCount, storageBytesUsed, jobsByStatus, toolUsage, recentActivity });
});

router.get("/dashboard/teams/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const teamId = parseIntParam(req.params.id);

  if (isNaN(teamId)) {
    res.status(400).json({ error: "Invalid team ID" });
    return;
  }

  const membership = await getTeamMembership(teamId, userId);
  if (!membership) {
    res.status(403).json({ error: "Not a member of this team" });
    return;
  }

  const members = await db
    .select({ id: usersTable.id, name: usersTable.name })
    .from(teamMembershipsTable)
    .innerJoin(usersTable, eq(teamMembershipsTable.userId, usersTable.id))
    .where(eq(teamMembershipsTable.teamId, teamId));

  const memberIds = members.map((m) => m.id);

  const [files, allJobs, teamConvs] = await Promise.all([
    db.select().from(filesTable).where(eq(filesTable.teamId, teamId)),
    memberIds.length > 0
      ? db.select().from(jobsTable).where(inArray(jobsTable.userId, memberIds))
      : Promise.resolve([] as typeof jobsTable.$inferSelect[]),
    db.select().from(conversations).where(eq(conversations.teamId, teamId)),
  ]);

  const teamFileIds = new Set(files.map((f) => f.id));
  const teamConvIds = new Set(teamConvs.map((c) => c.id));

  const teamJobs = allJobs.filter(
    (j) =>
      (j.inputFileId !== null && teamFileIds.has(j.inputFileId)) ||
      (j.conversationId !== null && teamConvIds.has(j.conversationId))
  );

  const jobsByMember: Record<number, { count: number; lastActive: string | null }> = {};
  for (const j of teamJobs) {
    if (j.userId === null) continue;
    if (!jobsByMember[j.userId]) jobsByMember[j.userId] = { count: 0, lastActive: null };
    jobsByMember[j.userId].count++;
    const ts = j.updatedAt?.toISOString() ?? j.createdAt.toISOString();
    if (!jobsByMember[j.userId].lastActive || ts > jobsByMember[j.userId].lastActive!) {
      jobsByMember[j.userId].lastActive = ts;
    }
  }

  const memberActivity = members.map((m) => ({
    userId: m.id,
    name: m.name,
    jobCount: jobsByMember[m.id]?.count ?? 0,
    lastActive: jobsByMember[m.id]?.lastActive ?? null,
  }));

  res.json({
    fileCount: files.length,
    storageBytesUsed: files.reduce((s, f) => s + (f.sizeBytes ?? 0), 0),
    conversationCount: teamConvs.length,
    memberActivity,
  });
});

router.get("/dashboard/orgs/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseIntParam(req.params.id);

  if (isNaN(orgId)) {
    res.status(400).json({ error: "Invalid org ID" });
    return;
  }

  const membership = await getOrgMembership(orgId, userId);
  if (!membership) {
    res.status(403).json({ error: "Not a member of this org" });
    return;
  }

  const orgTeams = await db.select({ id: teamsTable.id }).from(teamsTable).where(eq(teamsTable.orgId, orgId));
  const teamIds = orgTeams.map((t) => t.id);

  const orgMembers = await db
    .select({ id: usersTable.id })
    .from(orgMembershipsTable)
    .innerJoin(usersTable, eq(orgMembershipsTable.userId, usersTable.id))
    .where(eq(orgMembershipsTable.orgId, orgId));
  const memberIds = orgMembers.map((m) => m.id);

  const [teamFiles, teamConvs] = await Promise.all([
    teamIds.length > 0
      ? db.select({ id: filesTable.id, sizeBytes: filesTable.sizeBytes }).from(filesTable).where(inArray(filesTable.teamId, teamIds))
      : Promise.resolve([] as { id: number; sizeBytes: number | null }[]),
    teamIds.length > 0
      ? db.select({ id: conversations.id }).from(conversations).where(inArray(conversations.teamId, teamIds))
      : Promise.resolve([] as { id: number }[]),
  ]);

  const teamFileIds = new Set(teamFiles.map((f) => f.id));
  const teamConvIds = new Set(teamConvs.map((c) => c.id));

  // Only count jobs that operated on org team files or org team conversations — not personal work
  const allMemberJobs =
    memberIds.length > 0
      ? await db.select().from(jobsTable).where(inArray(jobsTable.userId, memberIds))
      : ([] as typeof jobsTable.$inferSelect[]);

  const orgJobs = allMemberJobs.filter(
    (j) =>
      (j.inputFileId !== null && teamFileIds.has(j.inputFileId)) ||
      (j.conversationId !== null && teamConvIds.has(j.conversationId))
  );

  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const recentJobs = orgJobs.filter((j) => new Date(j.createdAt) >= twelveMonthsAgo);

  const monthCounts: Record<string, number> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthCounts[key] = 0;
  }
  for (const j of recentJobs) {
    const d = new Date(j.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (key in monthCounts) monthCounts[key]++;
  }
  const monthlyJobs = Object.entries(monthCounts).map(([month, count]) => ({ month, count }));

  const toolCounts: Record<string, number> = {};
  for (const j of orgJobs) toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
  const topTools = Object.entries(toolCounts)
    .map(([toolId, count]) => ({ toolId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  res.json({
    fileCount: teamFiles.length,
    storageBytesUsed: teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0),
    memberCount: memberIds.length,
    monthlyJobs,
    topTools,
  });
});

// ─── Unified export endpoint ────────────────────────────────────────────────
// GET /api/dashboard/export?format=csv|pdf&scope=account|team|org&teamId=X&orgId=Y&from=ISO&to=ISO
router.get("/dashboard/export", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const format = req.query.format === "pdf" ? "pdf" : "csv";
  const scope = (req.query.scope as string) ?? "account";

  const fromDate = req.query.from ? new Date(req.query.from as string) : new Date(0);
  const toDate = req.query.to ? new Date(req.query.to as string) : new Date();

  // Validate dates
  if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
    res.status(400).json({ error: "Invalid from or to date parameter" });
    return;
  }

  if (scope === "team") {
    const teamId = parseIntParam(req.query.teamId as string ?? "");
    if (isNaN(teamId)) { res.status(400).json({ error: "teamId required for team scope" }); return; }

    const membership = await getTeamMembership(teamId, userId);
    if (!membership) { res.status(403).json({ error: "Not a member of this team" }); return; }

    const teamFiles = await db
      .select()
      .from(filesTable)
      .where(and(eq(filesTable.teamId, teamId), gte(filesTable.createdAt, fromDate)));
    const filteredFiles = teamFiles.filter((f) => f.createdAt <= toDate);

    const members = await db
      .select({ id: usersTable.id, name: usersTable.name })
      .from(teamMembershipsTable)
      .innerJoin(usersTable, eq(teamMembershipsTable.userId, usersTable.id))
      .where(eq(teamMembershipsTable.teamId, teamId));

    if (format === "pdf") {
      const doc = await PDFDocument.create();
      const page = doc.addPage([595.28, 841.89]);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const { height } = page.getSize();
      let y = height - 60;
      const draw = (text: string, x: number, size: number, isBold = false) => {
        page.drawText(text, { x, y, size, font: isBold ? bold : font, color: isBold ? rgb(0.4, 0.3, 0.9) : rgb(0.1, 0.1, 0.1) });
        y -= size + 6;
      };
      draw("Noversa Team Report", 50, 20, true);
      draw(`${fromDate.toLocaleDateString()} – ${toDate.toLocaleDateString()}`, 50, 10, false);
      y -= 10;
      draw(`Files: ${filteredFiles.length}`, 60, 12);
      draw(`Storage: ${fmtBytes(filteredFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))}`, 60, 12);
      draw(`Members: ${members.length}`, 60, 12);
      const pdfBytes = await doc.save();
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "attachment; filename=\"team-report.pdf\"");
      res.send(Buffer.from(pdfBytes));
      return;
    }

    const rows: string[][] = [
      ["Report", "Team Analytics"], ["Generated", new Date().toISOString()],
      ["Period", `${fromDate.toISOString()} to ${toDate.toISOString()}`], [],
      ["Files", String(filteredFiles.length)],
      ["Storage", fmtBytes(filteredFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))],
      ["Members", String(members.length)], [],
      ["File Name", "Size", "Created At"],
      ...filteredFiles.map((f) => [f.displayName ?? f.originalName, fmtBytes(f.sizeBytes ?? 0), f.createdAt.toISOString()]),
    ];
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=\"team-report.csv\"");
    res.send(buildCsv(rows));
    return;
  }

  if (scope === "org") {
    const orgId = parseIntParam(req.query.orgId as string ?? "");
    if (isNaN(orgId)) { res.status(400).json({ error: "orgId required for org scope" }); return; }

    const membership = await getOrgMembership(orgId, userId);
    if (!membership) { res.status(403).json({ error: "Not a member of this org" }); return; }

    const orgTeams = await db.select({ id: teamsTable.id }).from(teamsTable).where(eq(teamsTable.orgId, orgId));
    const teamIds = orgTeams.map((t) => t.id);

    const orgMembers = await db
      .select({ id: usersTable.id, name: usersTable.name })
      .from(orgMembershipsTable)
      .innerJoin(usersTable, eq(orgMembershipsTable.userId, usersTable.id))
      .where(eq(orgMembershipsTable.orgId, orgId));
    const memberIds = orgMembers.map((m) => m.id);

    const teamFilesRaw = teamIds.length > 0
      ? await db.select().from(filesTable).where(and(inArray(filesTable.teamId, teamIds), gte(filesTable.createdAt, fromDate)))
      : [];
    const teamFiles = teamFilesRaw.filter((f) => f.createdAt <= toDate);

    const toolCounts: Record<string, number> = {};
    if (memberIds.length > 0) {
      const memberJobs = await db.select().from(jobsTable).where(
        and(inArray(jobsTable.userId, memberIds), gte(jobsTable.createdAt, fromDate))
      );
      const rangedJobs = memberJobs.filter((j) => j.createdAt <= toDate);
      for (const j of rangedJobs) toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
    }
    const topTools = Object.entries(toolCounts).sort((a, b) => b[1] - a[1]);

    if (format === "pdf") {
      const doc = await PDFDocument.create();
      const page = doc.addPage([595.28, 841.89]);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const { height } = page.getSize();
      let y = height - 60;
      const draw = (text: string, x: number, size: number, isBold = false) => {
        page.drawText(text, { x, y, size, font: isBold ? bold : font, color: isBold ? rgb(0.4, 0.3, 0.9) : rgb(0.1, 0.1, 0.1) });
        y -= size + 6;
      };
      draw("Noversa Organization Report", 50, 20, true);
      draw(`${fromDate.toLocaleDateString()} – ${toDate.toLocaleDateString()}`, 50, 10, false);
      y -= 10;
      draw(`Files: ${teamFiles.length}`, 60, 12);
      draw(`Storage: ${fmtBytes(teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))}`, 60, 12);
      draw(`Members: ${memberIds.length}`, 60, 12);
      if (topTools.length > 0) {
        y -= 8;
        draw("Top Tools", 50, 14, true);
        for (const [toolId, count] of topTools.slice(0, 8))
          draw(`${(TOOL_LABELS_EXPORT[toolId] ?? toolId).padEnd(24)} ${count}`, 60, 11);
      }
      const pdfBytes = await doc.save();
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "attachment; filename=\"org-report.pdf\"");
      res.send(Buffer.from(pdfBytes));
      return;
    }

    const rows: string[][] = [
      ["Report", "Organization Analytics"], ["Generated", new Date().toISOString()],
      ["Period", `${fromDate.toISOString()} to ${toDate.toISOString()}`], [],
      ["Files", String(teamFiles.length)],
      ["Storage", fmtBytes(teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))],
      ["Members", String(memberIds.length)], [],
      ["Tool", "Count"], ...topTools.map(([t, c]) => [TOOL_LABELS_EXPORT[t] ?? t, String(c)]), [],
      ["Member Name"], ...orgMembers.map((m) => [m.name]),
    ];
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=\"org-report.csv\"");
    res.send(buildCsv(rows));
    return;
  }

  // Default: account scope
  const [files, jobs] = await Promise.all([
    db.select().from(filesTable).where(and(eq(filesTable.userId, userId), gte(filesTable.createdAt, fromDate))),
    db.select().from(jobsTable).where(and(eq(jobsTable.userId, userId), gte(jobsTable.createdAt, fromDate))),
  ]);
  const filteredFiles = files.filter((f) => f.createdAt <= toDate);
  const filteredJobs = jobs.filter((j) => j.createdAt <= toDate);

  const storageBytesUsed = filteredFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0);
  const jobsByStatus: Record<string, number> = { completed: 0, failed: 0, processing: 0, queued: 0 };
  const toolCounts: Record<string, number> = {};
  for (const j of filteredJobs) {
    if (j.status in jobsByStatus) jobsByStatus[j.status]++;
    toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
  }
  const toolUsage = Object.entries(toolCounts).map(([toolId, count]) => ({ toolId, count })).sort((a, b) => b.count - a.count);

  if (format === "pdf") {
    const pdfBytes = await buildAccountPdf({ fileCount: filteredFiles.length, storageBytesUsed, jobsByStatus, toolUsage });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=\"account-report.pdf\"");
    res.send(Buffer.from(pdfBytes));
    return;
  }

  const rows: string[][] = [
    ["Report", "Account Analytics"], ["Generated", new Date().toISOString()],
    ["Period", `${fromDate.toISOString()} to ${toDate.toISOString()}`], [],
    ["Files", String(filteredFiles.length)], ["Storage", fmtBytes(storageBytesUsed)],
    ["Completed", String(jobsByStatus["completed"])], ["Failed", String(jobsByStatus["failed"])], [],
    ["Tool", "Count"], ...toolUsage.map((t) => [TOOL_LABELS_EXPORT[t.toolId] ?? t.toolId, String(t.count)]), [],
    ["File Name", "Size", "Created At"],
    ...filteredFiles.map((f) => [f.displayName ?? f.originalName, fmtBytes(f.sizeBytes ?? 0), f.createdAt.toISOString()]),
  ];
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=\"account-report.csv\"");
  res.send(buildCsv(rows));
});

// ─── Shared helpers for export ─────────────────────────────────────────────

const TOOL_LABELS_EXPORT: Record<string, string> = {
  compress_pdf: "Compress PDF",
  protect_pdf: "Protect PDF",
  unlock_pdf: "Unlock PDF",
  rotate_pdf: "Rotate PDF",
  merge_pdf: "Merge PDF",
  split_pdf: "Split PDF",
  extract_pages: "Extract Pages",
  delete_pages: "Delete Pages",
  watermark_pdf: "Watermark PDF",
  number_pages: "Add Page Numbers",
};

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

function buildCsv(rows: string[][]): string {
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
}

async function buildAccountPdf(data: {
  fileCount: number;
  storageBytesUsed: number;
  jobsByStatus: Record<string, number>;
  toolUsage: Array<{ toolId: string; count: number }>;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const { height } = page.getSize();
  let y = height - 60;

  const draw = (text: string, x: number, size: number, isBold = false, color = rgb(0, 0, 0)) => {
    page.drawText(text, { x, y, size, font: isBold ? bold : font, color });
    y -= size + 6;
  };

  draw("Noversa Account Report", 50, 20, true, rgb(0.4, 0.3, 0.9));
  draw(`Generated ${new Date().toLocaleString()}`, 50, 10, false, rgb(0.5, 0.5, 0.5));
  y -= 10;

  draw("Summary", 50, 14, true);
  draw(`Files stored:        ${data.fileCount}`, 60, 11);
  draw(`Storage used:        ${fmtBytes(data.storageBytesUsed)}`, 60, 11);
  draw(`Jobs completed:      ${data.jobsByStatus["completed"] ?? 0}`, 60, 11);
  draw(`Jobs failed:         ${data.jobsByStatus["failed"] ?? 0}`, 60, 11);
  draw(`Jobs processing:     ${data.jobsByStatus["processing"] ?? 0}`, 60, 11);
  y -= 8;

  if (data.toolUsage.length > 0) {
    draw("Top Tools Used", 50, 14, true);
    for (const { toolId, count } of data.toolUsage.slice(0, 10)) {
      draw(`${(TOOL_LABELS_EXPORT[toolId] ?? toolId).padEnd(24)} ${count}`, 60, 11);
    }
  }

  return doc.save();
}

// GET /api/dashboard/me/export?format=csv|pdf
router.get("/dashboard/me/export", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const format = req.query.format === "pdf" ? "pdf" : "csv";

  const [files, jobs] = await Promise.all([
    db.select().from(filesTable).where(eq(filesTable.userId, userId)),
    db.select().from(jobsTable).where(eq(jobsTable.userId, userId)),
  ]);

  const storageBytesUsed = files.reduce((s, f) => s + (f.sizeBytes ?? 0), 0);
  const jobsByStatus: Record<string, number> = { completed: 0, failed: 0, processing: 0, queued: 0 };
  const toolCounts: Record<string, number> = {};
  for (const j of jobs) {
    if (j.status in jobsByStatus) jobsByStatus[j.status]++;
    toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
  }
  const toolUsage = Object.entries(toolCounts)
    .map(([toolId, count]) => ({ toolId, count }))
    .sort((a, b) => b.count - a.count);

  if (format === "pdf") {
    const pdfBytes = await buildAccountPdf({ fileCount: files.length, storageBytesUsed, jobsByStatus, toolUsage });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=\"account-report.pdf\"");
    res.send(Buffer.from(pdfBytes));
    return;
  }

  const rows: string[][] = [
    ["Report", "Account Analytics"],
    ["Generated", new Date().toISOString()],
    [],
    ["Metric", "Value"],
    ["Files Stored", String(files.length)],
    ["Storage Used", fmtBytes(storageBytesUsed)],
    ["Jobs Completed", String(jobsByStatus["completed"])],
    ["Jobs Failed", String(jobsByStatus["failed"])],
    ["Jobs Processing", String(jobsByStatus["processing"])],
    ["Jobs Queued", String(jobsByStatus["queued"])],
    [],
    ["Tool", "Job Count"],
    ...toolUsage.map((t) => [TOOL_LABELS_EXPORT[t.toolId] ?? t.toolId, String(t.count)]),
    [],
    ["File Name", "Size (bytes)", "Created At"],
    ...files.map((f) => [f.displayName ?? f.originalName, String(f.sizeBytes ?? 0), f.createdAt.toISOString()]),
  ];

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=\"account-report.csv\"");
  res.send(buildCsv(rows));
});

// GET /api/dashboard/teams/:id/export?format=csv|pdf
router.get("/dashboard/teams/:id/export", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const teamId = parseIntParam(req.params.id);
  if (isNaN(teamId)) { res.status(400).json({ error: "Invalid team ID" }); return; }

  const membership = await getTeamMembership(teamId, userId);
  if (!membership) { res.status(403).json({ error: "Not a member of this team" }); return; }

  const format = req.query.format === "pdf" ? "pdf" : "csv";

  const members = await db
    .select({ id: usersTable.id, name: usersTable.name })
    .from(teamMembershipsTable)
    .innerJoin(usersTable, eq(teamMembershipsTable.userId, usersTable.id))
    .where(eq(teamMembershipsTable.teamId, teamId));

  const memberIds = members.map((m) => m.id);
  const teamFiles = await db.select().from(filesTable).where(eq(filesTable.teamId, teamId));

  if (format === "pdf") {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595.28, 841.89]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const { height } = page.getSize();
    let y = height - 60;
    const draw = (text: string, x: number, size: number, isBold = false) => {
      page.drawText(text, { x, y, size, font: isBold ? bold : font, color: isBold ? rgb(0.4, 0.3, 0.9) : rgb(0.1, 0.1, 0.1) });
      y -= size + 6;
    };
    draw("Noversa Team Report", 50, 20, true);
    draw(`Generated ${new Date().toLocaleString()}`, 50, 10, false);
    y -= 10;
    draw(`Team Files: ${teamFiles.length}`, 60, 12);
    draw(`Storage Used: ${fmtBytes(teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))}`, 60, 12);
    draw(`Members: ${members.length}`, 60, 12);
    const pdfBytes = await doc.save();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=\"team-report.pdf\"");
    res.send(Buffer.from(pdfBytes));
    return;
  }

  const rows: string[][] = [
    ["Report", "Team Analytics"],
    ["Generated", new Date().toISOString()],
    [],
    ["Metric", "Value"],
    ["Team Files", String(teamFiles.length)],
    ["Storage Used", fmtBytes(teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))],
    ["Members", String(members.length)],
    [],
    ["Member Name", "Member ID"],
    ...members.map((m) => [m.name, String(m.id)]),
    [],
    ["File Name", "Size (bytes)", "Created At"],
    ...teamFiles.map((f) => [f.displayName ?? f.originalName, String(f.sizeBytes ?? 0), f.createdAt.toISOString()]),
  ];

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=\"team-report.csv\"");
  res.send(buildCsv(rows));
});

// GET /api/dashboard/orgs/:id/export?format=csv|pdf
router.get("/dashboard/orgs/:id/export", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const orgId = parseIntParam(req.params.id);
  if (isNaN(orgId)) { res.status(400).json({ error: "Invalid org ID" }); return; }

  const membership = await getOrgMembership(orgId, userId);
  if (!membership) { res.status(403).json({ error: "Not a member of this org" }); return; }

  const format = req.query.format === "pdf" ? "pdf" : "csv";

  const orgTeams = await db.select({ id: teamsTable.id }).from(teamsTable).where(eq(teamsTable.orgId, orgId));
  const teamIds = orgTeams.map((t) => t.id);

  const orgMembers = await db
    .select({ id: usersTable.id, name: usersTable.name })
    .from(orgMembershipsTable)
    .innerJoin(usersTable, eq(orgMembershipsTable.userId, usersTable.id))
    .where(eq(orgMembershipsTable.orgId, orgId));
  const memberIds = orgMembers.map((m) => m.id);

  const teamFiles =
    teamIds.length > 0
      ? await db.select({ id: filesTable.id, sizeBytes: filesTable.sizeBytes, originalName: filesTable.originalName, createdAt: filesTable.createdAt }).from(filesTable).where(inArray(filesTable.teamId, teamIds))
      : [];

  const toolCounts: Record<string, number> = {};
  if (memberIds.length > 0) {
    const memberJobs = await db.select().from(jobsTable).where(inArray(jobsTable.userId, memberIds));
    for (const j of memberJobs) toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
  }
  const topTools = Object.entries(toolCounts).sort((a, b) => b[1] - a[1]);

  if (format === "pdf") {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595.28, 841.89]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const { height } = page.getSize();
    let y = height - 60;
    const draw = (text: string, x: number, size: number, isBold = false) => {
      page.drawText(text, { x, y, size, font: isBold ? bold : font, color: isBold ? rgb(0.4, 0.3, 0.9) : rgb(0.1, 0.1, 0.1) });
      y -= size + 6;
    };
    draw("Noversa Organization Report", 50, 20, true);
    draw(`Generated ${new Date().toLocaleString()}`, 50, 10, false);
    y -= 10;
    draw(`Team Files: ${teamFiles.length}`, 60, 12);
    draw(`Storage Used: ${fmtBytes(teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))}`, 60, 12);
    draw(`Members: ${memberIds.length}`, 60, 12);
    y -= 8;
    if (topTools.length > 0) {
      draw("Top Tools", 50, 14, true);
      for (const [toolId, count] of topTools.slice(0, 8)) {
        draw(`${(TOOL_LABELS_EXPORT[toolId] ?? toolId).padEnd(24)} ${count}`, 60, 11);
      }
    }
    const pdfBytes = await doc.save();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=\"org-report.pdf\"");
    res.send(Buffer.from(pdfBytes));
    return;
  }

  const rows: string[][] = [
    ["Report", "Organization Analytics"],
    ["Generated", new Date().toISOString()],
    [],
    ["Metric", "Value"],
    ["Team Files", String(teamFiles.length)],
    ["Storage Used", fmtBytes(teamFiles.reduce((s, f) => s + (f.sizeBytes ?? 0), 0))],
    ["Members", String(memberIds.length)],
    [],
    ["Tool", "Job Count"],
    ...topTools.map(([toolId, count]) => [TOOL_LABELS_EXPORT[toolId] ?? toolId, String(count)]),
    [],
    ["Member Name"],
    ...orgMembers.map((m) => [m.name]),
  ];

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=\"org-report.csv\"");
  res.send(buildCsv(rows));
});

export default router;
