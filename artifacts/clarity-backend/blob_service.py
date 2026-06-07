"""
Blob Storage adapter — stores files in /tmp/clarity-uploads/ instead of Azure.
Preserves the same BlobService interface so no other file needs to change.
"""
from __future__ import annotations

import logging
import os
import re
import uuid
from pathlib import Path

logger = logging.getLogger(__name__)

_UPLOAD_DIR = Path("/tmp/clarity-uploads")
_SAFE_FILENAME = re.compile(r"[^\w\-.]")


def _sanitize_filename(filename: str) -> str:
    base = filename.replace("\\", "/").split("/")[-1]
    safe = _SAFE_FILENAME.sub("_", base)
    return safe.lstrip(".") or "document"


class BlobService:
    def __init__(self, connection_string: str | None, container: str | None) -> None:
        self._container = container or "documents"
        logger.info("blob_service.init: using local /tmp/clarity-uploads/")

    @property
    def available(self) -> bool:
        return True

    async def ensure_container(self) -> None:
        _UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        logger.info("blob_service.ensure_container: /tmp/clarity-uploads/ ready")

    async def upload(
        self,
        file_bytes: bytes,
        original_filename: str,
        content_type: str,
        user_id: str = "default-user",
    ) -> str:
        _UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        safe_name = _sanitize_filename(original_filename)
        blob_name = f"{user_id}/{uuid.uuid4().hex}/{safe_name}"
        dest = _UPLOAD_DIR / blob_name.replace("/", "_")
        dest.write_bytes(file_bytes)
        logger.info("blob_service.upload: saved %s (%d bytes)", blob_name, len(file_bytes))
        return blob_name

    async def delete(self, blob_name: str) -> None:
        dest = _UPLOAD_DIR / blob_name.replace("/", "_")
        try:
            dest.unlink(missing_ok=True)
        except Exception as exc:
            logger.warning("blob_service.delete: %s", exc)

    async def close(self) -> None:
        pass
