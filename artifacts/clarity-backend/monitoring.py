"""
Monitoring adapter — no-op (Azure Monitor telemetry removed).
Preserves the same configure_monitoring() / track_event() interface so no
other file needs to change.
"""
from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


def configure_monitoring(connection_string: str | None) -> None:
    logger.info("monitoring.configure: no-op (Azure Monitor not configured)")


def track_event(name: str, properties: dict[str, Any] | None = None) -> None:
    pass
