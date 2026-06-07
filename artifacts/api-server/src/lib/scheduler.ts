import {
  db,
  usersTable,
  filesTable,
  jobsTable,
  organizationsTable,
  orgMembershipsTable,
  teamsTable,
  conversations,
  alertsTable,
} from "@workspace/db";
import { eq, and, inArray, gte, sql } from "drizzle-orm";
import { logger } from "./logger";
import { sendMail, buildDigestHtml, buildAlertHtml } from "./mailer";

const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB org-level soft limit
const STORAGE_ALERT_THRESHOLD = 0.9;
const FAILED_RATE_THRESHOLD = 0.2;
const SPIKE_MULTIPLIER = 10;

// ---------------------------------------------------------------------------
// Locale-aware digest time check
// ---------------------------------------------------------------------------
function isUserDigestTime(timezone: string): boolean {
  try {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value ?? "-1", 10);
    return weekday === "Mon" && hour === 9;
  } catch {
    // Unknown timezone — fall back to UTC
    const now = new Date();
    return now.getUTCDay() === 1 && now.getUTCHours() === 9;
  }
}

const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

function digestNotSentThisWeek(lastSentAt: Date | null): boolean {
  if (!lastSentAt) return true;
  return Date.now() - lastSentAt.getTime() > SIX_DAYS_MS;
}

// ---------------------------------------------------------------------------
// Weekly digest
// ---------------------------------------------------------------------------
async function runWeeklyDigest(): Promise<void> {
  logger.info("Running weekly digest tick");
  try {
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.weeklyDigestOptIn, true));

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    for (const user of users) {
      // Check if it is Monday 09:xx in the user's own timezone
      const tz: string = (user as any).timezone ?? "UTC";
      if (!isUserDigestTime(tz)) continue;

      // Avoid duplicate sends within the same week
      const lastSent: Date | null = (user as any).lastDigestSentAt ?? null;
      if (!digestNotSentThisWeek(lastSent)) continue;

      try {
        const [files, recentJobs] = await Promise.all([
          db.select().from(filesTable).where(eq(filesTable.userId, user.id)),
          db
            .select()
            .from(jobsTable)
            .where(and(eq(jobsTable.userId, user.id), gte(jobsTable.createdAt, sevenDaysAgo))),
        ]);

        const storageBytesUsed = files.reduce((s, f) => s + (f.sizeBytes ?? 0), 0);
        const jobsCompleted = recentJobs.filter((j) => j.status === "completed").length;
        const jobsFailed = recentJobs.filter((j) => j.status === "failed").length;

        const toolCounts: Record<string, number> = {};
        for (const j of recentJobs) {
          toolCounts[j.toolId] = (toolCounts[j.toolId] ?? 0) + 1;
        }
        const topToolId =
          Object.entries(toolCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

        const TOOL_LABELS: Record<string, string> = {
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

        await sendMail({
          to: user.email,
          subject: "Your weekly Noversa digest",
          html: buildDigestHtml({
            userName: user.name,
            fileCount: files.length,
            storageBytesUsed,
            jobsCompleted,
            jobsFailed,
            topTool: topToolId ? (TOOL_LABELS[topToolId] ?? topToolId) : null,
          }),
        });

        // Record send time so we don't double-send this week
        await db
          .update(usersTable)
          .set({ lastDigestSentAt: new Date() } as any)
          .where(eq(usersTable.id, user.id));

        logger.info({ userId: user.id, timezone: tz }, "Digest sent");
      } catch (userErr) {
        logger.error({ err: userErr, userId: user.id }, "Failed to send digest to user");
      }
    }
  } catch (err) {
    logger.error({ err }, "Weekly digest job failed");
  }
}

// ---------------------------------------------------------------------------
// Alert deduplication helper
// ---------------------------------------------------------------------------
async function createAlertIfNew(
  orgId: number,
  type: string,
  message: string,
  severity: "warning" | "critical"
): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [existing] = await db
    .select({ id: alertsTable.id })
    .from(alertsTable)
    .where(
      and(
        eq(alertsTable.orgId, orgId),
        eq(alertsTable.type, type),
        eq(alertsTable.resolved, false),
        gte(alertsTable.createdAt, since)
      )
    );
  if (existing) return false;

  await db.insert(alertsTable).values({ orgId, type, message, severity });
  return true;
}

// ---------------------------------------------------------------------------
// Email org admins when new alerts fire
// ---------------------------------------------------------------------------
async function notifyAdmins(
  orgId: number,
  alerts: Array<{ message: string; severity: string; createdAt: Date }>
): Promise<void> {
  const [org] = await db
    .select()
    .from(organizationsTable)
    .where(
      and(eq(organizationsTable.id, orgId), eq(organizationsTable.alertEmailOptIn, true))
    );
  if (!org) return;

  const admins = await db
    .select({ email: usersTable.email, name: usersTable.name })
    .from(orgMembershipsTable)
    .innerJoin(usersTable, eq(orgMembershipsTable.userId, usersTable.id))
    .where(
      and(
        eq(orgMembershipsTable.orgId, orgId),
        sql`${orgMembershipsTable.role} IN ('owner', 'admin')`
      )
    );

  for (const admin of admins) {
    await sendMail({
      to: admin.email,
      subject: `⚠ Noversa alert for ${org.name}`,
      html: buildAlertHtml({ adminName: admin.name, orgName: org.name, alerts }),
    });
  }
}

// ---------------------------------------------------------------------------
// Alert engine
// ---------------------------------------------------------------------------
async function runAlertEngine(): Promise<void> {
  logger.info("Running alert engine");
  try {
    const orgs = await db.select().from(organizationsTable);

    for (const org of orgs) {
      const fired: Array<{ message: string; severity: string; createdAt: Date }> = [];
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      // Gather org teams + members
      const orgTeams = await db
        .select({ id: teamsTable.id })
        .from(teamsTable)
        .where(eq(teamsTable.orgId, org.id));
      const teamIds = orgTeams.map((t) => t.id);

      const orgMemberRows = await db
        .select({ userId: orgMembershipsTable.userId })
        .from(orgMembershipsTable)
        .where(eq(orgMembershipsTable.orgId, org.id));
      const memberIds = orgMemberRows.map((m) => m.userId);

      if (memberIds.length === 0) continue;

      // Org files (files belonging to org's teams) and team conversation IDs
      const [teamFileRows, teamConvRows] = await Promise.all([
        teamIds.length > 0
          ? db
              .select({ id: filesTable.id, sizeBytes: filesTable.sizeBytes })
              .from(filesTable)
              .where(inArray(filesTable.teamId, teamIds))
          : Promise.resolve([] as { id: number; sizeBytes: number | null }[]),
        teamIds.length > 0
          ? db
              .select({ id: conversations.id })
              .from(conversations)
              .where(inArray(conversations.teamId, teamIds))
          : Promise.resolve([] as { id: number }[]),
      ]);
      const teamFileIds = new Set(teamFileRows.map((f) => f.id));
      const teamConvIds = new Set(teamConvRows.map((c) => c.id));

      const allMemberJobs = await db
        .select()
        .from(jobsTable)
        .where(inArray(jobsTable.userId, memberIds));

      const orgJobs = allMemberJobs.filter(
        (j) =>
          (j.inputFileId !== null && teamFileIds.has(j.inputFileId)) ||
          (j.conversationId !== null && teamConvIds.has(j.conversationId))
      );

      // ── Rule 1: failed-job rate > 20% over last 24h ──────────────────────
      const recentJobs = orgJobs.filter((j) => j.createdAt >= oneDayAgo);
      if (recentJobs.length >= 5) {
        const failedCount = recentJobs.filter((j) => j.status === "failed").length;
        const rate = failedCount / recentJobs.length;
        if (rate > FAILED_RATE_THRESHOLD) {
          const pct = Math.round(rate * 100);
          const msg = `High failure rate: ${pct}% of ${recentJobs.length} org jobs failed in the last 24 h`;
          const isNew = await createAlertIfNew(org.id, "failed_rate", msg, "critical");
          if (isNew) fired.push({ message: msg, severity: "critical", createdAt: new Date() });
        }
      }

      // ── Rule 2: org total storage > 90% of 5 GB org soft limit ───────────
      const orgStorageBytes = teamFileRows.reduce((s, f) => s + (f.sizeBytes ?? 0), 0);
      if (orgStorageBytes >= STORAGE_LIMIT_BYTES * STORAGE_ALERT_THRESHOLD) {
        const pct = Math.round((orgStorageBytes / STORAGE_LIMIT_BYTES) * 100);
        const msg = `Storage warning: ${org.name} is using ${pct}% of the 5 GB org storage soft limit`;
        const isNew = await createAlertIfNew(org.id, "storage_limit", msg, "warning");
        if (isNew) fired.push({ message: msg, severity: "warning", createdAt: new Date() });
      }

      // ── Rule 3: any user runs 10× their 7-day average today ──────────────
      const todayStart = new Date(now);
      todayStart.setUTCHours(0, 0, 0, 0);

      for (const memberId of memberIds) {
        const memberOrgJobs = orgJobs.filter((j) => j.userId === memberId);
        const todaysJobs = memberOrgJobs.filter((j) => j.createdAt >= todayStart).length;
        const weekJobs = memberOrgJobs.filter(
          (j) => j.createdAt >= sevenDaysAgo && j.createdAt < todayStart
        ).length;
        const dailyAvg = weekJobs / 7;

        if (dailyAvg > 0 && todaysJobs >= SPIKE_MULTIPLIER * dailyAvg) {
          const [u] = await db
            .select({ name: usersTable.name })
            .from(usersTable)
            .where(eq(usersTable.id, memberId));
          const msg = `Usage spike: ${u?.name ?? `user #${memberId}`} ran ${todaysJobs} jobs today vs 7-day avg of ${dailyAvg.toFixed(1)}`;
          const isNew = await createAlertIfNew(org.id, "user_spike", msg, "warning");
          if (isNew) fired.push({ message: msg, severity: "warning", createdAt: new Date() });
        }
      }

      if (fired.length > 0) {
        await notifyAdmins(org.id, fired).catch((err) =>
          logger.error({ err, orgId: org.id }, "Failed to notify admins")
        );
      }
    }
  } catch (err) {
    logger.error({ err }, "Alert engine failed");
  }
}

// ---------------------------------------------------------------------------
// Start scheduler — runs a tick every 5 minutes
// ---------------------------------------------------------------------------
export function startScheduler(): void {
  const INTERVAL_MS = 5 * 60 * 1000;

  // Digest: checked every tick; isUserDigestTime() per user determines whether to send
  // Alerts: run once per UTC hour (deduplicated by hourKey)
  let lastAlertsHourKey = "";

  const hourKey = (d: Date) =>
    `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}-${d.getUTCHours()}`;

  const tick = async () => {
    const now = new Date();
    const key = hourKey(now);

    // Digest: run every tick so per-user locale windows are honoured
    void runWeeklyDigest();

    // Alerts: run once per hour
    if (key !== lastAlertsHourKey) {
      lastAlertsHourKey = key;
      void runAlertEngine();
    }
  };

  setInterval(() => {
    tick().catch((err) => logger.error({ err }, "Scheduler tick error"));
  }, INTERVAL_MS);

  logger.info({ intervalMs: INTERVAL_MS }, "Scheduler started");
}
