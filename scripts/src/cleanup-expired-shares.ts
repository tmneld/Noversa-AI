/**
 * cleanup-expired-shares.ts
 *
 * Standalone script to delete share rows that expired more than 30 days ago.
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run cleanup-expired-shares
 *
 * This can be run manually or wired into a scheduled job (e.g. a cron task or
 * a platform-level scheduled workflow). The same sweep also runs automatically
 * on every GET /api/files/:id/shares request (lazy-delete strategy), so running
 * this script is only needed to catch rows for files that are never re-opened
 * by their owner.
 *
 * Environment variables required:
 *   DATABASE_URL — PostgreSQL connection string
 */

import { db, fileSharesTable } from "@workspace/db";
import { and, isNotNull, sql } from "drizzle-orm";

async function main(): Promise<void> {
  console.log("Starting expired share link cleanup...");

  const deleted = await db
    .delete(fileSharesTable)
    .where(
      and(
        isNotNull(fileSharesTable.expiresAt),
        sql`${fileSharesTable.expiresAt} < NOW() - INTERVAL '30 days'`
      )
    )
    .returning({ id: fileSharesTable.id });

  console.log(`Deleted ${deleted.length} expired share row(s) older than 30 days.`);

  await db.$client.end();
}

main().catch((err) => {
  console.error("cleanup-expired-shares failed:", err);
  process.exit(1);
});
