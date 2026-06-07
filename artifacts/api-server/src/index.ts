import http from "http";
import { createHmac, timingSafeEqual } from "node:crypto";
import { WebSocketServer } from "ws";
import app from "./app";
import { logger } from "./lib/logger";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { startScheduler } from "./lib/scheduler";
import { setupWSConnection } from "./lib/yjs-server";

// Ensure the full-text search columns + GIN index exist. Idempotent — runs
// on every boot so fresh environments (and ones provisioned before this
// feature) are self-healing without a separate migration step.
async function ensureSearchSchema(): Promise<void> {
  try {
    await db.execute(sql`
      ALTER TABLE files
        ADD COLUMN IF NOT EXISTS extracted_text text,
        ADD COLUMN IF NOT EXISTS indexing_status text DEFAULT 'pending'
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS files_fts_idx
        ON files USING GIN (
          to_tsvector('simple',
            coalesce(display_name,'') || ' ' || coalesce(original_name,'') || ' ' || coalesce(extracted_text,'')
          )
        )
    `);
    logger.info("Full-text search schema verified");
  } catch (err) {
    logger.error({ err }, "Failed to ensure search schema");
  }
}
void ensureSearchSchema();

// Ensure version history + comments schema columns and tables exist.
async function ensureCommentsSchema(): Promise<void> {
  try {
    await db.execute(sql`
      ALTER TABLE files
        ADD COLUMN IF NOT EXISTS parent_file_id integer,
        ADD COLUMN IF NOT EXISTS version_label text
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS file_comments (
        id serial PRIMARY KEY,
        file_id integer NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        body text NOT NULL,
        parent_id integer,
        created_at timestamptz NOT NULL DEFAULT NOW(),
        updated_at timestamptz NOT NULL DEFAULT NOW()
      )
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS file_comments_file_id_idx ON file_comments(file_id)
    `);
    await db.execute(sql`
      ALTER TABLE file_shares
        ADD COLUMN IF NOT EXISTS comments_visible boolean NOT NULL DEFAULT false
    `);
    logger.info("Comments + version schema verified");
  } catch (err) {
    logger.error({ err }, "Failed to ensure comments schema");
  }
}
void ensureCommentsSchema();

// Ensure analytics schema: alerts table + digest/alert opt-in columns
async function ensureAnalyticsSchema(): Promise<void> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS alerts (
        id serial PRIMARY KEY,
        org_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        type text NOT NULL,
        message text NOT NULL,
        severity text NOT NULL DEFAULT 'warning',
        resolved boolean NOT NULL DEFAULT false,
        resolved_at timestamptz,
        seen boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT NOW()
      )
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS alerts_org_id_idx ON alerts(org_id)
    `);
    await db.execute(sql`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS weekly_digest_opt_in boolean NOT NULL DEFAULT false
    `);
    await db.execute(sql`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'UTC'
    `);
    await db.execute(sql`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS last_digest_sent_at timestamptz
    `);
    await db.execute(sql`
      ALTER TABLE organizations
        ADD COLUMN IF NOT EXISTS alert_email_opt_in boolean NOT NULL DEFAULT false
    `);
    logger.info("Analytics schema verified");
  } catch (err) {
    logger.error({ err }, "Failed to ensure analytics schema");
  }
}
void ensureAnalyticsSchema();

async function ensureAuditSchema(): Promise<void> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS org_audit_events (
        id serial PRIMARY KEY,
        org_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        actor_user_id integer REFERENCES users(id) ON DELETE SET NULL,
        actor_name text NOT NULL,
        action text NOT NULL,
        target_type text,
        target_id integer,
        target_name text,
        created_at timestamptz NOT NULL DEFAULT NOW()
      )
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS org_audit_events_org_id_idx ON org_audit_events(org_id)
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS org_audit_events_created_at_idx ON org_audit_events(created_at DESC)
    `);
    await db.execute(sql`
      ALTER TABLE organizations
        ADD COLUMN IF NOT EXISTS seat_count integer NOT NULL DEFAULT 5
    `);
    await db.execute(sql`
      UPDATE org_memberships SET role = 'editor' WHERE role = 'member'
    `);
    await db.execute(sql`
      UPDATE invitations SET role = 'editor' WHERE role = 'member'
    `);
    await db.execute(sql`
      DO $$ BEGIN
        ALTER TABLE org_memberships ADD CONSTRAINT org_memberships_role_chk
          CHECK (role IN ('owner', 'admin', 'editor', 'viewer'));
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    logger.info("Audit schema verified");
  } catch (err) {
    logger.error({ err }, "Failed to ensure audit schema");
  }
}
void ensureAuditSchema();

async function ensureLatexSchema(): Promise<void> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS latex_documents (
        id serial PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title text NOT NULL DEFAULT 'Untitled Document',
        content text NOT NULL DEFAULT '',
        yjs_state text,
        share_token uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT NOW(),
        updated_at timestamptz NOT NULL DEFAULT NOW()
      )
    `);
    await db.execute(sql`
      ALTER TABLE latex_documents
        ADD COLUMN IF NOT EXISTS share_token uuid NOT NULL DEFAULT gen_random_uuid()
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS latex_documents_user_id_idx ON latex_documents(user_id)
    `);
    logger.info("LaTeX schema verified");
  } catch (err) {
    logger.error({ err }, "Failed to ensure LaTeX schema");
  }
}
void ensureLatexSchema();

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = http.createServer(app);

// Yjs WebSocket collaboration server
const wss = new WebSocketServer({ noServer: true });

/**
 * Replicate cookie-signature's unsign() using Node crypto so we can verify
 * express-session cookies in the WebSocket upgrade path without an HTTP
 * middleware chain.
 *
 * express-session produces:  s:<sessionId>.<base64-hmac-sha256>
 * cookie-signature.sign(val, secret) = val + "." + sha256_hmac(val, secret).base64().replace(/=+$/,"")
 * cookie-signature.unsign(val, secret) verifies that and returns val or false.
 */
function unsignCookie(signedValue: string, secret: string): string | false {
  const dotIdx = signedValue.lastIndexOf(".");
  if (dotIdx === -1) return false;
  const str = signedValue.slice(0, dotIdx);
  const expectedMac = createHmac("sha256", secret)
    .update(str)
    .digest("base64")
    .replace(/=+$/, "");
  // Pad both sides to the same length for timing-safe comparison
  const macA = Buffer.from(expectedMac);
  const macB = Buffer.alloc(macA.length);
  macB.write(signedValue.slice(dotIdx + 1));
  return timingSafeEqual(macA, macB) ? str : false;
}

/**
 * Extract and VERIFY the session ID from the express-session signed cookie.
 * Returns null if the cookie is absent, has an invalid format, or the HMAC
 * does not match (i.e. the cookie was forged or tampered with).
 */
function parseAndVerifySessionId(cookieHeader: string, cookieName: string): string | null {
  const secret = process.env["SESSION_SECRET"];
  if (!secret) return null;

  const pairs = cookieHeader.split(";").map((s) => s.trim());
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const rawValue = decodeURIComponent(pair.slice(eqIdx + 1).trim());
    if (name !== cookieName) continue;

    // express-session signed cookies start with "s:"
    if (!rawValue.startsWith("s:")) return null;
    const withoutPrefix = rawValue.slice(2); // "<sessionId>.<hmac>"

    const verified = unsignCookie(withoutPrefix, secret);
    return verified === false ? null : verified; // verified is the sessionId
  }
  return null;
}

/**
 * Resolve the userId from the session cookie by querying the sessions table.
 * Returns null if the session is missing, expired, or has no userId.
 */
async function getSessionUserId(req: http.IncomingMessage): Promise<number | null> {
  const cookieHeader = req.headers.cookie ?? "";
  const sessionId = parseAndVerifySessionId(cookieHeader, "noversa.sid");
  if (!sessionId) return null;
  try {
    const result = await db.execute(
      sql`SELECT sess FROM sessions WHERE sid = ${sessionId} AND expire > NOW()`
    );
    const row = (result as any).rows?.[0];
    if (!row?.sess) return null;
    const sess = typeof row.sess === "string" ? JSON.parse(row.sess) : row.sess;
    return typeof sess?.userId === "number" ? sess.userId : null;
  } catch {
    return null;
  }
}

server.on("upgrade", (req, socket, head) => {
  const url = req.url ?? "";
  if (!url.startsWith("/api/latex/collab/")) {
    socket.destroy();
    return;
  }

  const docName = url.replace("/api/latex/collab/", "").split("?")[0];
  const docId = parseInt(docName, 10);

  if (isNaN(docId) || docId <= 0) {
    socket.destroy();
    return;
  }

  // Parse optional share token from query string (?token=...)
  const qs = url.includes("?") ? url.slice(url.indexOf("?") + 1) : "";
  const rawTokenParam = new URLSearchParams(qs).get("token") ?? null;
  // Validate UUID format before sending to DB to avoid cast errors
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const shareTokenParam = rawTokenParam && UUID_RE.test(rawTokenParam) ? rawTokenParam : null;

  // Authenticate: validate session before upgrading (cookie HMAC verified)
  getSessionUserId(req).then(async (userId) => {
    if (!userId) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }

    // Authorise: owner OR any authenticated user who supplies a valid share token
    let authQuery;
    if (shareTokenParam) {
      authQuery = db.execute(
        sql`SELECT id FROM latex_documents WHERE id = ${docId} AND (user_id = ${userId} OR share_token = ${shareTokenParam}::uuid)`
      );
    } else {
      authQuery = db.execute(
        sql`SELECT id FROM latex_documents WHERE id = ${docId} AND user_id = ${userId}`
      );
    }
    const docRows = await authQuery;
    if (!(docRows as any).rows?.length) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
      setupWSConnection(ws, req, { docName, gc: true }).catch(() => {
        try { ws.close(); } catch { /* ignore */ }
      });
    });
  }).catch(() => {
    socket.destroy();
  });
});

server.listen(port, (err?: Error) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  startScheduler();
});
