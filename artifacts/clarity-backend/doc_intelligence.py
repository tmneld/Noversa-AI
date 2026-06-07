"""
Azure AI Document Intelligence service for NeuroFocus.

Extracts clean, structured text from uploaded PDF and Word documents using
the prebuilt-read model. Supports PDF, DOCX, DOC, and common image formats
(PNG, JPG, TIFF) including OCR for scanned documents.

Two-stage file validation:
  1. Content-Type header check (fast, first gate)
  2. Magic byte check (verifies actual file bytes match claimed type)

Text is returned as a single string ready to pass into /api/summarise.
Page count is returned so the frontend can show a preview hint.

Graceful degradation: if DOC_INTELLIGENCE_ENDPOINT / DOC_INTELLIGENCE_KEY
are not configured, the service falls back to a local parser (pypdf for PDFs,
python-docx for Word files). Images require Azure and return a clear error.
"""
from __future__ import annotations

import io
import logging

logger = logging.getLogger(__name__)

# Supported MIME types and their friendly names for error messages
SUPPORTED_TYPES: dict[str, str] = {
    "application/pdf": "PDF",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word (.docx)",
    "application/msword": "Word (.doc)",
    "image/jpeg": "JPEG image",
    "image/png": "PNG image",
    "image/tiff": "TIFF image",
    "image/bmp": "BMP image",
}

# Magic byte signatures per MIME type.
# These are the actual first bytes of valid files — used to detect spoofed
# content types (e.g. an .exe uploaded with content_type: application/pdf).
_SIGNATURES: dict[str, list[bytes]] = {
    "application/pdf": [b"%PDF"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
        b"PK\x03\x04"  # DOCX is a ZIP-based format
    ],
    "application/msword": [
        b"\xd0\xcf\x11\xe0"  # OLE2 compound document (legacy .doc)
    ],
    "image/jpeg": [b"\xff\xd8\xff"],
    "image/png": [b"\x89PNG\r\n\x1a\n"],
    "image/tiff": [b"II*\x00", b"MM\x00*"],  # little-endian and big-endian TIFF
    "image/bmp": [b"BM"],
}

# Azure Document Intelligence prebuilt model — extracts text and layout
_MODEL = "prebuilt-read"

# Max file size: 20 MB (Azure hard limit is 500 MB, but we keep it reasonable)
MAX_FILE_BYTES = 20 * 1024 * 1024

# MIME types that require OCR (image-based) and cannot be parsed locally
_IMAGE_TYPES = {"image/jpeg", "image/png", "image/tiff", "image/bmp"}


def _matches_magic(file_bytes: bytes, content_type: str) -> bool:
    """
    Verify that the first bytes of the file match the claimed content type.
    Returns False if the content type is unknown or bytes don't match any
    known signature — fail safe.
    """
    signatures = _SIGNATURES.get(content_type, [])
    if not signatures:
        return False
    return any(file_bytes[: len(sig)] == sig for sig in signatures)


# ── Local fallback parsers ─────────────────────────────────────────────────── #

def _local_extract_pdf(file_bytes: bytes) -> tuple[str, int]:
    """
    Extract text from a PDF using pypdf (no Azure required).
    Returns (text, page_count). Raises ValueError if text is empty.
    """
    try:
        import pypdf  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "pypdf is not installed. Run: pip install pypdf"
        ) from exc

    reader = pypdf.PdfReader(io.BytesIO(file_bytes))
    page_count = len(reader.pages)
    lines: list[str] = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            lines.append(page_text.strip())

    text = "\n\n".join(lines).strip()
    if not text:
        raise ValueError(
            "We couldn't find any readable text in that PDF. "
            "It may be a scanned image — upload requires document text "
            "to be selectable. Try running it through an OCR tool first."
        )
    return text, page_count


def _local_extract_docx(file_bytes: bytes) -> tuple[str, int]:
    """
    Extract text from a DOCX file using python-docx (no Azure required).
    Returns (text, estimated_page_count). Raises ValueError if text is empty.
    """
    try:
        import docx  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "python-docx is not installed. Run: pip install python-docx"
        ) from exc

    doc = docx.Document(io.BytesIO(file_bytes))
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    text = "\n\n".join(paragraphs).strip()
    if not text:
        raise ValueError(
            "We couldn't find any readable text in that Word document. "
            "Please make sure the document contains actual text content."
        )
    # Rough page estimate: ~300 words per page
    word_count = len(text.split())
    page_count = max(1, round(word_count / 300))
    return text, page_count


def _local_extract(file_bytes: bytes, content_type: str) -> tuple[str, int]:
    """
    Local text extraction without Azure. Supports PDF and DOCX only.
    Images require Azure OCR — raises RuntimeError for those.
    """
    if content_type == "application/pdf":
        return _local_extract_pdf(file_bytes)
    if content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return _local_extract_docx(file_bytes)
    if content_type == "application/msword":
        raise ValueError(
            "Legacy .doc files require Azure Document Intelligence to read. "
            "Please convert your document to .docx or PDF and try again."
        )
    if content_type in _IMAGE_TYPES:
        raise ValueError(
            "Reading text from images requires Azure Document Intelligence (OCR). "
            "Please upload a PDF or Word document instead, or configure "
            "DOC_INTELLIGENCE_ENDPOINT and DOC_INTELLIGENCE_KEY."
        )
    raise ValueError(
        f"Unsupported file type for local extraction: {content_type}"
    )


class DocIntelligenceService:
    """
    Async wrapper around Azure AI Document Intelligence with local fallback.

    When Azure credentials are configured, uses the prebuilt-read model for
    full OCR support (PDFs, DOCX, images). When unconfigured, falls back to
    pypdf (PDF) and python-docx (DOCX) for text-layer documents. Image files
    require Azure and return a clear error when it is not configured.
    """

    def __init__(self, endpoint: str | None, key: str | None) -> None:
        self._client = None

        if endpoint and key:
            try:
                from azure.ai.formrecognizer.aio import DocumentAnalysisClient
                from azure.core.credentials import AzureKeyCredential

                self._client = DocumentAnalysisClient(
                    endpoint, AzureKeyCredential(key)
                )
                logger.info(
                    "doc_intelligence.init",
                    extra={"event": "client_ready", "model": _MODEL},
                )
            except Exception as exc:
                logger.warning(
                    "doc_intelligence.init",
                    extra={"event": "client_failed", "error": str(exc)},
                )
        else:
            logger.info(
                "doc_intelligence.init",
                extra={
                    "event": "local_fallback_active",
                    "reason": "DOC_INTELLIGENCE_ENDPOINT or DOC_INTELLIGENCE_KEY not set — "
                              "using local parser (PDF + DOCX only; images not supported)",
                },
            )

    # ── Public interface ──────────────────────────────────────────────────── #

    @property
    def available(self) -> bool:
        """True when Azure client is configured. False uses local fallback."""
        return self._client is not None

    async def extract_text(
        self,
        file_bytes: bytes,
        content_type: str,
    ) -> tuple[str, int]:
        """
        Extract text from document bytes.

        Returns (extracted_text, page_count).
        Raises ValueError for unsupported types, oversized files, spoofed
        content types, or documents with no extractable text.
        Raises RuntimeError only for unexpected Azure-side failures.

        When Azure is not configured, falls back to local pypdf / python-docx.
        Image files return a clear ValueError when Azure is not configured.
        """
        # Gate 1: content type header
        if content_type not in SUPPORTED_TYPES:
            raise ValueError(
                "File type not supported. Please upload a "
                f"{', '.join(SUPPORTED_TYPES.values())} file."
            )

        # Gate 2: file size
        if len(file_bytes) > MAX_FILE_BYTES:
            raise ValueError(
                "File is too large (max 20 MB). "
                "Try splitting the document into smaller sections."
            )

        # Gate 3: magic byte verification — catches spoofed content types
        if not _matches_magic(file_bytes, content_type):
            logger.warning(
                "doc_intelligence.extract",
                extra={
                    "event": "magic_mismatch",
                    "claimed_type": content_type,
                },
            )
            raise ValueError(
                "The file doesn't match its reported type. "
                "Please make sure you're uploading an unmodified file."
            )

        # Use Azure when available; fall back to local parser otherwise
        if self._client is not None:
            return await self._azure_extract(file_bytes, content_type)
        else:
            return _local_extract(file_bytes, content_type)

    async def _azure_extract(
        self, file_bytes: bytes, content_type: str
    ) -> tuple[str, int]:
        """Extract text using Azure Document Intelligence."""
        try:
            poller = await self._client.begin_analyze_document(
                _MODEL,
                document=file_bytes,
            )
            result = await poller.result()
        except Exception as exc:
            logger.error(
                "doc_intelligence.extract",
                extra={"event": "extraction_failed", "error": str(exc)},
            )
            raise RuntimeError(
                "We had trouble reading that document. "
                "Please check the file isn't corrupted and try again."
            ) from exc

        text = _build_text(result)
        page_count = len(result.pages) if result.pages else 1

        # Gate 4: empty result — encrypted, blank, or image-only document
        if not text.strip():
            raise ValueError(
                "We couldn't find any readable text in that document. "
                "If it's a scanned image, make sure the scan quality is clear. "
                "If it's password-protected, please remove the password first."
            )

        logger.info(
            "doc_intelligence.extract",
            extra={
                "event": "extraction_ok",
                "page_count": page_count,
                "char_count": len(text),
                "source": "azure",
            },
        )

        return text, page_count

    async def close(self) -> None:
        """Release the underlying HTTP connection pool."""
        if self._client is not None:
            await self._client.close()


# ── Helpers ───────────────────────────────────────────────────────────────── #

def _build_text(result) -> str:
    """
    Concatenate extracted text from all pages into a single clean string.

    Prefers result.content (available in azure-ai-formrecognizer 3.3.x and
    azure-ai-documentintelligence) which is the canonical full-text string
    returned by prebuilt-read. Falls back to assembling from page.lines for
    older SDK behaviour.
    """
    # Preferred path: direct content string on the result object
    if getattr(result, "content", None):
        return result.content.strip()

    # Fallback: assemble from pages → lines
    if not result.pages:
        return ""

    lines: list[str] = []
    for page in result.pages:
        if not page.lines:
            continue
        for line in page.lines:
            content = line.content.strip()
            if content:
                lines.append(content)
        lines.append("")  # blank line between pages

    return "\n".join(lines).strip()
