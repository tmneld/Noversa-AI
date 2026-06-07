"""
Key Vault adapter — reads from os.environ instead of Azure Key Vault.
Preserves the same patch_settings_from_keyvault() interface so no other
file needs to change.
"""
from __future__ import annotations
import logging
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from config import Settings

logger = logging.getLogger(__name__)


def patch_settings_from_keyvault(settings: "Settings") -> "Settings":
    """No-op adapter: secrets come from environment variables directly."""
    logger.info("keyvault.patch: using env vars (Azure Key Vault not configured)")
    return settings
