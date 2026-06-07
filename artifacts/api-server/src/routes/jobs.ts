import { Router, type IRouter } from "express";
import { db, jobsTable, filesTable, teamMembershipsTable } from "@workspace/db";
import { eq, and, or } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { processPdfJob, analyzeCompressionLevels } from "../lib/pdf-processor";

const router: IRouter = Router();

async function getTeamMembership(teamId: number, userId: number) {
  const [m] = await db
    .select()
    .from(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId)));
  return m ?? null;
}

router.post("/jobs/analyze-compression", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { fileIds } = req.body as { fileIds?: unknown };

  if (!Array.isArray(fileIds) || fileIds.length === 0) {
    res.status(400).json({ error: "fileIds array is required" });
    return;
  }
  if (fileIds.length > 20) {
    res.status(400).json({ error: "Maximum 20 file IDs per request" });
    return;
  }

  type AnalysisResult = {
    fileId: number;
    sizeBytes: number;
    light: number;
    balanced: number;
    maximum: number;
    error?: string;
  };

  const results: AnalysisResult[] = [];

  for (const rawId of fileIds) {
    const fileId = parseInt(String(rawId), 10);
    if (isNaN(fileId)) { results.push({ fileId: 0, sizeBytes: 0, light: 0, balanced: 0, maximum: 0, error: "Invalid file ID" }); continue; }

    const [file] = await db.select().from(filesTable).where(eq(filesTable.id, fileId));
    if (!file) { results.push({ fileId, sizeBytes: 0, light: 0, balanced: 0, maximum: 0, error: "File not found" }); continue; }

    const isOwner = file.userId === session.userId;
    let isTeamMember = false;
    if (!isOwner && file.teamId) {
      const membership = await getTeamMembership(file.teamId, session.userId);
      isTeamMember = membership !== null;
    }
    if (!isOwner && !isTeamMember) {
      results.push({ fileId, sizeBytes: 0, light: 0, balanced: 0, maximum: 0, error: "Access denied" });
      continue;
    }

    if (file.mimeType !== "application/pdf") {
      results.push({ fileId, sizeBytes: file.sizeBytes, light: file.sizeBytes, balanced: file.sizeBytes, maximum: file.sizeBytes, error: "Not a PDF" });
      continue;
    }

    try {
      const est = await analyzeCompressionLevels(file.filePath, file.id);
      results.push({ fileId, sizeBytes: file.sizeBytes, ...est });
    } catch {
      results.push({ fileId, sizeBytes: file.sizeBytes, light: file.sizeBytes, balanced: file.sizeBytes, maximum: file.sizeBytes, error: "Analysis failed" });
    }
  }

  res.json({ results });
});

router.get("/jobs", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const convIdParam = req.query.conversationId;
  const convId = convIdParam ? parseInt(String(convIdParam), 10) : NaN;

  const rows = await db.select().from(jobsTable).where(
    !isNaN(convId)
      ? and(eq(jobsTable.userId, session.userId), eq(jobsTable.conversationId, convId))
      : eq(jobsTable.userId, session.userId)
  );

  const enriched = await Promise.all(rows.map(async (job) => {
    if (job.outputFileId) {
      const [outFile] = await db.select({ originalName: filesTable.originalName })
        .from(filesTable).where(eq(filesTable.id, job.outputFileId));
      return { ...job, outputFilename: outFile?.originalName ?? null };
    }
    return { ...job, outputFilename: null };
  }));

  res.json(enriched);
});

router.post("/jobs", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { toolId, inputFileId, conversationId, parameters } = req.body;

  if (!toolId || !inputFileId) {
    res.status(400).json({ error: "toolId and inputFileId are required" });
    return;
  }

  const [inputFile] = await db.select().from(filesTable).where(eq(filesTable.id, inputFileId));

  if (!inputFile) {
    res.status(400).json({ error: "Input file not found" });
    return;
  }

  // Allow if user owns file, or if file belongs to a team the user is a member of
  const isOwner = inputFile.userId === session.userId;
  let isTeamMember = false;
  if (!isOwner && inputFile.teamId) {
    const membership = await getTeamMembership(inputFile.teamId, session.userId);
    isTeamMember = membership !== null;
  }

  if (!isOwner && !isTeamMember) {
    res.status(403).json({ error: "Access denied to this file" });
    return;
  }

  const [job] = await db.insert(jobsTable).values({
    userId: session.userId,
    conversationId: conversationId || null,
    toolId,
    status: "queued",
    inputFileId,
    parameters: parameters != null ? JSON.stringify(parameters) : null,
  }).returning();

  res.status(201).json(job);

  processPdfJob(job.id, inputFile, toolId, parameters, session.userId).catch((err) => {
    req.log.error({ err, jobId: job.id }, "Job processing failed");
  });
});

router.post("/jobs/batch", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { jobs: jobRequests } = req.body as {
    jobs?: Array<{ toolId: string; inputFileId: number; parameters?: Record<string, unknown> }>
  };

  if (!Array.isArray(jobRequests) || jobRequests.length === 0) {
    res.status(400).json({ error: "jobs array is required" });
    return;
  }
  if (jobRequests.length > 20) {
    res.status(400).json({ error: "Maximum 20 jobs per batch" });
    return;
  }

  type BatchResult = { job?: typeof jobsTable.$inferSelect; error?: string; inputFileId?: number };
  const results: BatchResult[] = [];
  for (const req_job of jobRequests) {
    if (!req_job.toolId || !req_job.inputFileId) {
      results.push({ error: "toolId and inputFileId are required", inputFileId: req_job.inputFileId });
      continue;
    }

    const [inputFile] = await db.select().from(filesTable).where(eq(filesTable.id, req_job.inputFileId));
    if (!inputFile) {
      results.push({ error: "File not found", inputFileId: req_job.inputFileId });
      continue;
    }

    const isOwner = inputFile.userId === session.userId;
    let isTeamMember = false;
    if (!isOwner && inputFile.teamId) {
      const membership = await getTeamMembership(inputFile.teamId, session.userId);
      isTeamMember = membership !== null;
    }
    if (!isOwner && !isTeamMember) {
      results.push({ error: "Access denied to this file", inputFileId: req_job.inputFileId });
      continue;
    }

    const [job] = await db.insert(jobsTable).values({
      userId: session.userId,
      toolId: req_job.toolId,
      status: "queued",
      inputFileId: req_job.inputFileId,
      parameters: req_job.parameters != null ? JSON.stringify(req_job.parameters) : null,
    }).returning();

    results.push({ job });
    processPdfJob(job.id, inputFile, req_job.toolId, req_job.parameters, session.userId).catch((err) => {
      req.log?.error({ err, jobId: job.id }, "Batch job processing failed");
    });
  }

  const accepted = results.filter((r) => r.job).map((r) => r.job);
  const rejected = results.filter((r) => r.error).map((r) => ({ inputFileId: r.inputFileId, error: r.error }));
  res.status(201).json({ jobs: accepted, ...(rejected.length > 0 && { rejected }) });
});

router.get("/jobs/:id", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [job] = await db.select().from(jobsTable).where(
    and(eq(jobsTable.id, id), eq(jobsTable.userId, session.userId))
  );

  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(job);
});

export default router;
