"""
PostgreSQL repository — drop-in replacement for CosmosRepo.
Uses psycopg2 via asyncio.get_event_loop().run_in_executor so all methods
remain async and the rest of the codebase needs zero changes.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any

import psycopg2
import psycopg2.extras
from psycopg2 import pool as pg_pool

from config import Settings

logger = logging.getLogger(__name__)
_executor = ThreadPoolExecutor(max_workers=4)


def _utcnow() -> str:
    return datetime.now(timezone.utc).isoformat()


def _run(fn):
    """Schedule a synchronous callable on the thread-pool executor."""
    loop = asyncio.get_event_loop()
    return loop.run_in_executor(_executor, fn)


class CosmosRepo:
    """PostgreSQL adapter with identical async interface to the original CosmosRepo."""

    def __init__(self, settings: Settings):
        dsn = settings.database_url or os.getenv("DATABASE_URL", "")
        if not dsn:
            raise RuntimeError("DATABASE_URL is required for Noversa CalmFlow backend")
        self._pool = pg_pool.ThreadedConnectionPool(
            minconn=1,
            maxconn=10,
            dsn=dsn,
        )
        logger.info("db.init: PostgreSQL pool created")

    # ------------------------------------------------------------------ #
    #  Setup                                                               #
    # ------------------------------------------------------------------ #

    async def _ensure_containers(self) -> None:
        def _create():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT pg_advisory_lock(987654321)")
                    cur.execute("""
                        CREATE TABLE IF NOT EXISTS clarity_preferences (
                            user_id TEXT PRIMARY KEY,
                            data    JSONB NOT NULL DEFAULT '{}',
                            updated_at TIMESTAMPTZ DEFAULT NOW()
                        );
                        CREATE TABLE IF NOT EXISTS clarity_sessions (
                            id      TEXT PRIMARY KEY,
                            user_id TEXT NOT NULL,
                            data    JSONB NOT NULL DEFAULT '{}',
                            created_at TIMESTAMPTZ DEFAULT NOW()
                        );
                        CREATE INDEX IF NOT EXISTS idx_clarity_sessions_user
                            ON clarity_sessions(user_id);
                        CREATE TABLE IF NOT EXISTS clarity_conversations (
                            user_id  TEXT PRIMARY KEY,
                            messages JSONB NOT NULL DEFAULT '[]',
                            updated_at TIMESTAMPTZ DEFAULT NOW()
                        );
                        CREATE TABLE IF NOT EXISTS clarity_documents (
                            id      TEXT NOT NULL,
                            user_id TEXT NOT NULL,
                            data    JSONB NOT NULL DEFAULT '{}',
                            created_at TIMESTAMPTZ DEFAULT NOW(),
                            PRIMARY KEY (id, user_id)
                        );
                        CREATE INDEX IF NOT EXISTS idx_clarity_documents_user
                            ON clarity_documents(user_id);
                        CREATE TABLE IF NOT EXISTS clarity_memories (
                            user_id  TEXT PRIMARY KEY,
                            memories JSONB NOT NULL DEFAULT '[]',
                            updated_at TIMESTAMPTZ DEFAULT NOW()
                        );
                        CREATE TABLE IF NOT EXISTS clarity_patterns (
                            user_id  TEXT PRIMARY KEY,
                            patterns JSONB NOT NULL DEFAULT '[]',
                            updated_at TIMESTAMPTZ DEFAULT NOW()
                        );
                        CREATE TABLE IF NOT EXISTS clarity_tasks (
                            user_id TEXT PRIMARY KEY,
                            groups  JSONB NOT NULL DEFAULT '[]',
                            updated_at TIMESTAMPTZ DEFAULT NOW()
                        );
                    """)
                conn.commit()
                logger.info("db._ensure_containers: tables ready")
            except Exception as exc:
                conn.rollback()
                logger.warning("db._ensure_containers: %s (likely concurrent — tables already exist)", exc)
            finally:
                try:
                    with conn.cursor() as cur2:
                        cur2.execute("SELECT pg_advisory_unlock(987654321)")
                    conn.commit()
                except Exception:
                    pass
                self._pool.putconn(conn)
        await _run(_create)

    # ------------------------------------------------------------------ #
    #  Preferences                                                         #
    # ------------------------------------------------------------------ #

    async def get_preferences(self, user_id: str) -> dict | None:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        "SELECT data FROM clarity_preferences WHERE user_id = %s",
                        (user_id,),
                    )
                    row = cur.fetchone()
                    return dict(row["data"]) if row else None
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def upsert_preferences(self, user_id: str, prefs: dict) -> dict:
        def _upsert():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        """
                        INSERT INTO clarity_preferences(user_id, data, updated_at)
                        VALUES (%s, %s::jsonb, NOW())
                        ON CONFLICT (user_id) DO UPDATE
                          SET data = clarity_preferences.data || EXCLUDED.data,
                              updated_at = NOW()
                        RETURNING data
                        """,
                        (user_id, json.dumps(prefs)),
                    )
                    row = cur.fetchone()
                    conn.commit()
                    return dict(row["data"]) if row else prefs
            finally:
                self._pool.putconn(conn)
        return await _run(_upsert)

    # ------------------------------------------------------------------ #
    #  Sessions                                                            #
    # ------------------------------------------------------------------ #

    async def create_session(self, user_id: str, payload: dict) -> dict:
        def _create():
            conn = self._pool.getconn()
            try:
                doc = {"id": str(uuid.uuid4()), "user_id": user_id, "created_at": _utcnow(), **payload}
                with conn.cursor() as cur:
                    cur.execute(
                        "INSERT INTO clarity_sessions(id, user_id, data) VALUES (%s, %s, %s::jsonb)",
                        (doc["id"], user_id, json.dumps(doc)),
                    )
                conn.commit()
                return doc
            finally:
                self._pool.putconn(conn)
        return await _run(_create)

    async def list_sessions(self, user_id: str, limit: int = 20) -> list[dict]:
        def _list():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        "SELECT data FROM clarity_sessions WHERE user_id = %s ORDER BY created_at DESC LIMIT %s",
                        (user_id, limit),
                    )
                    return [dict(r["data"]) for r in cur.fetchall()]
            finally:
                self._pool.putconn(conn)
        return await _run(_list)

    # ------------------------------------------------------------------ #
    #  Conversations                                                       #
    # ------------------------------------------------------------------ #

    async def get_conversation(self, user_id: str) -> list[dict]:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        "SELECT messages FROM clarity_conversations WHERE user_id = %s",
                        (user_id,),
                    )
                    row = cur.fetchone()
                    return list(row["messages"]) if row else []
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def upsert_conversation(self, user_id: str, messages: list[dict]) -> None:
        def _upsert():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO clarity_conversations(user_id, messages, updated_at)
                        VALUES (%s, %s::jsonb, NOW())
                        ON CONFLICT (user_id) DO UPDATE
                          SET messages = EXCLUDED.messages, updated_at = NOW()
                        """,
                        (user_id, json.dumps(messages)),
                    )
                conn.commit()
            finally:
                self._pool.putconn(conn)
        await _run(_upsert)

    async def delete_conversation(self, user_id: str) -> None:
        def _del():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute("DELETE FROM clarity_conversations WHERE user_id = %s", (user_id,))
                conn.commit()
            finally:
                self._pool.putconn(conn)
        await _run(_del)

    # ------------------------------------------------------------------ #
    #  Documents                                                           #
    # ------------------------------------------------------------------ #

    async def get_user_documents(self, user_id: str) -> list[dict]:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        """
                        SELECT data - 'extracted_text' AS data
                        FROM clarity_documents
                        WHERE user_id = %s
                        ORDER BY created_at DESC
                        LIMIT 10
                        """,
                        (user_id,),
                    )
                    return [dict(r["data"]) for r in cur.fetchall()]
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def upsert_document(self, user_id: str, payload: dict) -> dict:
        def _upsert():
            conn = self._pool.getconn()
            try:
                doc = {"user_id": user_id, "created_at": _utcnow(), **payload}
                doc_id = doc.get("id", str(uuid.uuid4()))
                doc["id"] = doc_id
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO clarity_documents(id, user_id, data, created_at)
                        VALUES (%s, %s, %s::jsonb, NOW())
                        ON CONFLICT (id, user_id) DO UPDATE
                          SET data = EXCLUDED.data
                        """,
                        (doc_id, user_id, json.dumps(doc)),
                    )
                conn.commit()
                return doc
            finally:
                self._pool.putconn(conn)
        return await _run(_upsert)

    async def delete_document(self, user_id: str, doc_id: str) -> bool:
        def _del():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "DELETE FROM clarity_documents WHERE id = %s AND user_id = %s",
                        (doc_id, user_id),
                    )
                    deleted = cur.rowcount > 0
                conn.commit()
                return deleted
            finally:
                self._pool.putconn(conn)
        return await _run(_del)

    async def delete_all_documents(self, user_id: str) -> int:
        def _del():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute("DELETE FROM clarity_documents WHERE user_id = %s", (user_id,))
                    count = cur.rowcount
                conn.commit()
                return count
            finally:
                self._pool.putconn(conn)
        return await _run(_del)

    async def get_document(self, user_id: str, doc_id: str) -> dict | None:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        "SELECT data FROM clarity_documents WHERE id = %s AND user_id = %s",
                        (doc_id, user_id),
                    )
                    row = cur.fetchone()
                    return dict(row["data"]) if row else None
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def get_document_text(self, user_id: str, doc_id: str) -> str | None:
        doc = await self.get_document(user_id, doc_id)
        return doc.get("extracted_text") if doc else None

    # ------------------------------------------------------------------ #
    #  User Memory                                                         #
    # ------------------------------------------------------------------ #

    async def get_user_memories(self, user_id: str) -> list[str]:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute("SELECT memories FROM clarity_memories WHERE user_id = %s", (user_id,))
                    row = cur.fetchone()
                    return list(row["memories"]) if row else []
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def upsert_user_memories(self, user_id: str, memories: list[str]) -> None:
        def _upsert():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO clarity_memories(user_id, memories, updated_at)
                        VALUES (%s, %s::jsonb, NOW())
                        ON CONFLICT (user_id) DO UPDATE
                          SET memories = EXCLUDED.memories, updated_at = NOW()
                        """,
                        (user_id, json.dumps(memories)),
                    )
                conn.commit()
            finally:
                self._pool.putconn(conn)
        await _run(_upsert)

    # ------------------------------------------------------------------ #
    #  Learned Patterns                                                    #
    # ------------------------------------------------------------------ #

    async def get_learned_patterns(self, user_id: str) -> list[str]:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute("SELECT patterns FROM clarity_patterns WHERE user_id = %s", (user_id,))
                    row = cur.fetchone()
                    return list(row["patterns"]) if row else []
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def upsert_learned_patterns(self, user_id: str, patterns: list[str]) -> None:
        def _upsert():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO clarity_patterns(user_id, patterns, updated_at)
                        VALUES (%s, %s::jsonb, NOW())
                        ON CONFLICT (user_id) DO UPDATE
                          SET patterns = EXCLUDED.patterns, updated_at = NOW()
                        """,
                        (user_id, json.dumps(patterns)),
                    )
                conn.commit()
            finally:
                self._pool.putconn(conn)
        await _run(_upsert)

    # ------------------------------------------------------------------ #
    #  Task Groups                                                         #
    # ------------------------------------------------------------------ #

    async def get_task_groups(self, user_id: str) -> list[dict]:
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute("SELECT groups FROM clarity_tasks WHERE user_id = %s", (user_id,))
                    row = cur.fetchone()
                    return list(row["groups"]) if row else []
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def upsert_task_groups(self, user_id: str, groups: list[dict]) -> None:
        def _upsert():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO clarity_tasks(user_id, groups, updated_at)
                        VALUES (%s, %s::jsonb, NOW())
                        ON CONFLICT (user_id) DO UPDATE
                          SET groups = EXCLUDED.groups, updated_at = NOW()
                        """,
                        (user_id, json.dumps(groups)),
                    )
                conn.commit()
            finally:
                self._pool.putconn(conn)
        await _run(_upsert)

    # ------------------------------------------------------------------ #
    #  Noversa session lookup                                             #
    # ------------------------------------------------------------------ #

    async def get_user_id_from_session(self, sid: str) -> str | None:
        """Return the Noversa userId for a valid, non-expired session ID.

        connect-pg-simple stores sessions in a ``sessions`` table with columns
        ``sid TEXT``, ``sess JSONB``, and ``expire TIMESTAMPTZ``.  The ``sess``
        JSON object contains ``{"userId": "<uuid>", "cookie": {...}}``.
        Returns *None* if the session is missing, expired, or has no userId.
        """
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        "SELECT sess FROM sessions WHERE sid = %s AND expire > NOW()",
                        (sid,),
                    )
                    row = cur.fetchone()
                    if not row:
                        return None
                    sess = row["sess"]
                    if isinstance(sess, str):
                        sess = json.loads(sess)
                    user_id = sess.get("userId")
                    return str(user_id) if user_id else None
            except Exception as exc:
                logger.warning("db.get_user_id_from_session: %s", exc)
                return None
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    # ------------------------------------------------------------------ #
    #  Shared files table (unified storage)                               #
    # ------------------------------------------------------------------ #

    async def insert_shared_file(
        self,
        user_id_int: int,
        original_name: str,
        stored_name: str,
        file_path: str,
        mime_type: str,
        size_bytes: int,
        extracted_text: str | None = None,
    ) -> int:
        """Insert into the shared files table with tag 'clarity'. Returns new file ID."""
        def _insert():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO files(user_id, original_name, stored_name, mime_type,
                                         size_bytes, file_path, tags, extracted_text, indexing_status)
                        VALUES (%s, %s, %s, %s, %s, %s, ARRAY['clarity']::text[], %s, 'done')
                        RETURNING id
                        """,
                        (user_id_int, original_name, stored_name, mime_type,
                         size_bytes, file_path, extracted_text),
                    )
                    row = cur.fetchone()
                    conn.commit()
                    return row[0]
            finally:
                self._pool.putconn(conn)
        return await _run(_insert)

    async def get_shared_clarity_files(self, user_id_int: int) -> list[dict]:
        """Get all files owned by this user from the shared files table (any tag)."""
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        """
                        SELECT id::text AS id, original_name, mime_type, size_bytes, created_at, tags
                        FROM files
                        WHERE user_id = %s
                        ORDER BY created_at DESC
                        LIMIT 100
                        """,
                        (user_id_int,),
                    )
                    return [dict(r) for r in cur.fetchall()]
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def get_shared_clarity_file(self, user_id_int: int, file_id: int) -> dict | None:
        """Get a single shared file by ID (any tag, ownership-checked)."""
        def _get():
            conn = self._pool.getconn()
            try:
                with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                    cur.execute(
                        """
                        SELECT id::text AS id, original_name, mime_type, size_bytes,
                               file_path, extracted_text, created_at, tags
                        FROM files
                        WHERE id = %s AND user_id = %s
                        """,
                        (file_id, user_id_int),
                    )
                    row = cur.fetchone()
                    return dict(row) if row else None
            finally:
                self._pool.putconn(conn)
        return await _run(_get)

    async def delete_shared_clarity_file(self, user_id_int: int, file_id: int) -> bool:
        """Delete any shared file owned by this user. Returns True if a row was deleted."""
        def _del():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "DELETE FROM files WHERE id = %s AND user_id = %s",
                        (file_id, user_id_int),
                    )
                    deleted = cur.rowcount > 0
                    conn.commit()
                    return deleted
            finally:
                self._pool.putconn(conn)
        return await _run(_del)

    async def delete_all_shared_clarity_files(self, user_id_int: int) -> int:
        """Delete ALL shared files owned by this user. Returns count deleted.

        This intentionally removes all files (regardless of tag) to stay consistent
        with the listing, which shows all user-owned files from the shared table.
        """
        def _del():
            conn = self._pool.getconn()
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "DELETE FROM files WHERE user_id = %s",
                        (user_id_int,),
                    )
                    count = cur.rowcount
                    conn.commit()
                    return count
            finally:
                self._pool.putconn(conn)
        return await _run(_del)

    # ------------------------------------------------------------------ #
    #  Lifecycle                                                           #
    # ------------------------------------------------------------------ #

    async def close(self) -> None:
        self._pool.closeall()
        logger.info("db.close: PostgreSQL pool closed")
