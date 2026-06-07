/**
 * migrate-clarity-docs.ts
 *
 * One-time migration: copies clarity_documents rows for authenticated users
 * (those whose user_id is a numeric string) into the shared files table
 * with tags ['clarity', 'migrated'].  Skips rows already migrated.
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run migrate-clarity-docs
 *
 * Environment variables required:
 *   DATABASE_URL — PostgreSQL connection string
 */

import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const BATCH_SIZE = 100;

function guessContentType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    tiff: "image/tiff",
    tif: "image/tiff",
  };
  return map[ext] ?? "application/pdf";
}

async function main(): Promise<void> {
  console.log("Starting clarity_documents → files migration...");

  const countResult = await db.execute(sql`
    SELECT COUNT(*)::int AS count FROM clarity_documents
  `) as any;
  const countRows: any[] = Array.isArray(countResult) ? countResult : (countResult?.rows ?? []);
  const totalDocs = countRows[0]?.count ?? 0;
  console.log(`Found ${totalDocs} rows in clarity_documents`);

  let offset = 0;
  let migrated = 0;
  let skipped = 0;

  while (true) {
    const batchResult = await db.execute(sql`
      SELECT id, user_id, data, created_at
      FROM clarity_documents
      ORDER BY created_at ASC
      LIMIT ${BATCH_SIZE} OFFSET ${offset}
    `) as any;
    const rows: any[] = Array.isArray(batchResult) ? batchResult : (batchResult?.rows ?? []);
    if (rows.length === 0) break;

    for (const row of rows) {
      const userId = String(row.user_id ?? "");

      if (!/^\d+$/.test(userId)) {
        skipped++;
        continue;
      }

      const userIdInt = parseInt(userId, 10);
      const docData = typeof row.data === "string" ? JSON.parse(row.data) : (row.data ?? {});
      const filename: string = docData.filename || "document";
      const extractedText: string | null = docData.extracted_text || null;
      const mimeType = guessContentType(filename);
      const docId = String(row.id ?? "");
      const storedName = `migrated:${docId}`;

      const existCheck = await db.execute(sql`
        SELECT id FROM files
        WHERE user_id = ${userIdInt}
          AND stored_name = ${storedName}
        LIMIT 1
      `) as any;
      const existRows: any[] = Array.isArray(existCheck) ? existCheck : (existCheck?.rows ?? []);
      if (existRows.length > 0) {
        skipped++;
        continue;
      }

      try {
        // Legacy Clarity documents were stored in Azure Blob Storage, not the local
        // filesystem.  We do not download from Azure here, so file_path uses a
        // non-filesystem placeholder (migrated://...) that is clearly identifiable
        // and causes fs.existsSync() to return false, making the API server's
        // download route respond 404 gracefully rather than crashing.
        //
        // size_bytes is estimated from the UTF-8 byte length of the extracted text —
        // the actual original file was larger, but this gives a non-zero, realistic
        // order-of-magnitude value for display purposes.
        //
        // The record still provides full value in Clarity Mode (filename, extracted
        // text, creation date) and shows up in the PDF Assistant file list as a
        // "metadata-only" entry with a download limitation clearly implied by its
        // 'migrated' tag.
        const placeholderPath = `migrated://${docId}`;
        const estimatedBytes = extractedText ? Buffer.byteLength(extractedText, "utf8") : 0;
        await db.execute(sql`
          INSERT INTO files(
            user_id, original_name, stored_name, mime_type,
            size_bytes, file_path, tags, extracted_text, indexing_status, created_at
          ) VALUES (
            ${userIdInt},
            ${filename},
            ${storedName},
            ${mimeType},
            ${estimatedBytes},
            ${placeholderPath},
            ARRAY['clarity', 'migrated']::text[],
            ${extractedText},
            'done',
            ${(row.created_at as Date | string | null) ?? new Date()}
          )
          ON CONFLICT DO NOTHING
        `);
        migrated++;
        console.log(`  migrated doc ${docId} → user ${userIdInt}: "${filename}"`);
      } catch (err) {
        console.error(`  failed to migrate doc ${docId}:`, err);
      }
    }

    offset += BATCH_SIZE;
    if (rows.length < BATCH_SIZE) break;
  }

  console.log(`\nMigration complete: ${migrated} migrated, ${skipped} skipped (anonymous or already done).`);
  await db.$client.end();
}

main().catch((err) => {
  console.error("migrate-clarity-docs failed:", err);
  process.exit(1);
});
