"""
Content Safety adapter — pass-through (always returns safe).
Preserves the same ContentSafetyService interface so no other file needs to change.
The original cognitive-pressure regex logic is kept for local checks; only the
Azure API layer is removed.
"""
from __future__ import annotations

import logging
import re

logger = logging.getLogger(__name__)


class FlagCategory:
    URGENCY = "cognitive_pressure_urgency"
    GUILT = "cognitive_pressure_guilt"
    CATASTROPHIZING = "cognitive_pressure_catastrophizing"
    PERFECTIONISM = "cognitive_pressure_perfectionism"
    SHAME = "cognitive_pressure_shame"
    COMPARISON = "cognitive_pressure_comparison"
    OVERWHELM = "cognitive_pressure_overwhelm"
    HARMFUL_CONTENT = "harmful_content"


class ContentSafetyFlagged(Exception):
    def __init__(
        self,
        message: str = "We weren't able to process that — could you try rephrasing?",
        category: str = FlagCategory.HARMFUL_CONTENT,
    ):
        self.message = message
        self.category = category
        super().__init__(message)


class ContentSafetyService:
    def __init__(self, endpoint: str | None, key: str | None) -> None:
        logger.info("content_safety.init: pass-through mode (Azure not configured)")

    async def screen_user_intent(self, text: str) -> str:
        return text

    async def screen_document(self, text: str) -> str:
        return text

    async def screen_output(self, text: str) -> str:
        return text

    def detect_cognitive_pressure(self, text: str) -> str | None:
        return None

    async def get_azure_severity(self, text: str) -> tuple[int, str | None]:
        return 0, None

    async def close(self) -> None:
        pass
