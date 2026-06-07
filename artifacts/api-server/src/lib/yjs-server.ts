/**
 * Yjs WebSocket sync server with PostgreSQL persistence.
 * Loads Yjs binary state from latex_documents.yjs_state on first connect,
 * and debounce-saves updated state back to the DB on every document change.
 */
import * as Y from "yjs";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const encoding = (globalThis.require as NodeRequire)("lib0/encoding") as typeof import("lib0/encoding");
const decoding = (globalThis.require as NodeRequire)("lib0/decoding") as typeof import("lib0/decoding");
const syncProtocol = (globalThis.require as NodeRequire)("y-protocols/sync") as typeof import("y-protocols/sync");
const awarenessProtocol = (globalThis.require as NodeRequire)("y-protocols/awareness") as typeof import("y-protocols/awareness");

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

interface DocEntry {
  doc: Y.Doc;
  awareness: InstanceType<typeof awarenessProtocol.Awareness>;
  clients: Set<any>;
  saveTimer: ReturnType<typeof setTimeout> | null;
}

// In-memory store: docName -> shared Y.Doc
const docs = new Map<string, DocEntry>();
// Track docs that are being initialized to avoid duplicate loads
const initializing = new Map<string, Promise<DocEntry>>();

async function loadAndCreateDoc(docName: string): Promise<DocEntry> {
  const doc = new Y.Doc();
  const docId = parseInt(docName, 10);

  // Load persisted Yjs state from DB if available
  if (!isNaN(docId)) {
    try {
      const result = await db.execute(
        sql`SELECT yjs_state FROM latex_documents WHERE id = ${docId}`
      );
      const row = (result as any).rows?.[0];
      if (row?.yjs_state) {
        const buf = Buffer.from(row.yjs_state as string, "base64");
        Y.applyUpdate(doc, new Uint8Array(buf));
      }
    } catch {
      // DB load failure is non-fatal — start with empty doc
    }
  }

  const awareness = new awarenessProtocol.Awareness(doc);
  const entry: DocEntry = { doc, awareness, clients: new Set(), saveTimer: null };

  // Debounce-persist Yjs state to DB on every update
  const persistState = () => {
    if (entry.saveTimer) clearTimeout(entry.saveTimer);
    entry.saveTimer = setTimeout(async () => {
      if (isNaN(docId)) return;
      try {
        const state = Y.encodeStateAsUpdate(doc);
        const b64 = Buffer.from(state).toString("base64");
        await db.execute(
          sql`UPDATE latex_documents SET yjs_state = ${b64}, updated_at = NOW() WHERE id = ${docId}`
        );
      } catch {
        // Ignore persistence errors
      }
    }, 2_000);
  };
  doc.on("update", persistState);

  // Broadcast awareness updates to all connected clients
  awareness.on("update", ({ added, updated, removed }: any, _conn: any) => {
    const changedClients = [...added, ...updated, ...removed];
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(
      enc,
      awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients)
    );
    const msg = encoding.toUint8Array(enc);
    entry.clients.forEach((client: any) => {
      try { client.send(msg); } catch { /* ignore */ }
    });
  });

  docs.set(docName, entry);
  return entry;
}

async function getSharedDoc(docName: string): Promise<DocEntry> {
  if (docs.has(docName)) return docs.get(docName)!;

  // Deduplicate concurrent init requests for the same doc
  if (initializing.has(docName)) return initializing.get(docName)!;

  const promise = loadAndCreateDoc(docName).finally(() => {
    initializing.delete(docName);
  });
  initializing.set(docName, promise);
  return promise;
}

function sendSyncStep1(conn: any, doc: Y.Doc) {
  const enc = encoding.createEncoder();
  encoding.writeVarUint(enc, MESSAGE_SYNC);
  syncProtocol.writeSyncStep1(enc, doc);
  conn.send(encoding.toUint8Array(enc));
}

function sendAwarenessState(conn: any, awareness: InstanceType<typeof awarenessProtocol.Awareness>) {
  const clients = Array.from(awareness.getStates().keys());
  if (clients.length === 0) return;
  const enc = encoding.createEncoder();
  encoding.writeVarUint(enc, MESSAGE_AWARENESS);
  encoding.writeVarUint8Array(enc, awarenessProtocol.encodeAwarenessUpdate(awareness, clients));
  conn.send(encoding.toUint8Array(enc));
}

export async function setupWSConnection(
  conn: any,
  _req: any,
  opts: { docName?: string; gc?: boolean } = {}
) {
  const docName = opts.docName ?? "default";
  const entry = await getSharedDoc(docName);
  const { doc, awareness, clients } = entry;

  if (opts.gc !== undefined) doc.gc = opts.gc;

  conn.binaryType = "arraybuffer";
  clients.add(conn);

  // Track which awareness client IDs are owned by this connection so we
  // can remove exactly those states (and not the server's doc.clientID)
  // when the connection closes.
  const connAwarenessIds = new Set<number>();

  // Handle incoming messages
  conn.on("message", (rawMsg: ArrayBuffer | Buffer) => {
    try {
      const msg = new Uint8Array(rawMsg instanceof ArrayBuffer ? rawMsg : Buffer.from(rawMsg));
      const decoder = decoding.createDecoder(msg);
      const messageType = decoding.readVarUint(decoder);

      if (messageType === MESSAGE_SYNC) {
        const enc = encoding.createEncoder();
        encoding.writeVarUint(enc, MESSAGE_SYNC);
        syncProtocol.readSyncMessage(decoder, enc, doc, conn);
        const reply = encoding.toUint8Array(enc);
        if (reply.length > 1) conn.send(reply);
      } else if (messageType === MESSAGE_AWARENESS) {
        const update = decoding.readVarUint8Array(decoder);
        // Record which client IDs this connection controls so we can clean up on close
        try {
          const updateDecoder = decoding.createDecoder(update);
          const len = decoding.readVarUint(updateDecoder);
          for (let i = 0; i < len; i++) {
            connAwarenessIds.add(decoding.readVarUint(updateDecoder));
            decoding.readVarUint(updateDecoder); // clock
            decoding.readVarString(updateDecoder); // state JSON
          }
        } catch { /* decoding errors are non-fatal */ }
        awarenessProtocol.applyAwarenessUpdate(awareness, update, conn);
      }
    } catch {
      // Ignore malformed messages
    }
  });

  // Broadcast doc updates to other clients
  const updateHandler = (update: Uint8Array, _origin: any) => {
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, MESSAGE_SYNC);
    syncProtocol.writeUpdate(enc, update);
    const msg = encoding.toUint8Array(enc);
    clients.forEach((client: any) => {
      if (client !== conn && client.readyState === 1) {
        try { client.send(msg); } catch { /* ignore */ }
      }
    });
  };
  doc.on("update", updateHandler);

  // Handle disconnect
  conn.on("close", () => {
    clients.delete(conn);
    doc.off("update", updateHandler);
    // Remove only the awareness states owned by this connection
    const idsToRemove = connAwarenessIds.size > 0
      ? Array.from(connAwarenessIds)
      : [];
    if (idsToRemove.length > 0) {
      awarenessProtocol.removeAwarenessStates(awareness, idsToRemove, conn);
    }

    if (clients.size === 0) {
      setTimeout(() => {
        if (clients.size === 0) {
          // Clear save timer and destroy doc
          if (entry.saveTimer) {
            clearTimeout(entry.saveTimer);
            entry.saveTimer = null;
          }
          doc.destroy();
          docs.delete(docName);
        }
      }, 30_000);
    }
  });

  // Send initial sync handshake
  sendSyncStep1(conn, doc);

  // Send current doc state (sync step 2)
  {
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, MESSAGE_SYNC);
    syncProtocol.writeSyncStep2(enc, doc);
    const msg = encoding.toUint8Array(enc);
    if (msg.length > 1) conn.send(msg);
  }

  sendAwarenessState(conn, awareness);
}
