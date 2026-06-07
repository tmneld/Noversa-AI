from __future__ import annotations

import os
from functools import lru_cache
from typing import Optional

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Azure OpenAI via shared LaTeX credentials (highest priority)
    latex_azure_openai_endpoint: str = os.getenv("LATEX_AZURE_OPENAI_ENDPOINT", "")
    latex_azure_openai_api_key: str = os.getenv("LATEX_AZURE_OPENAI_API_KEY", "")
    latex_azure_openai_deployment_name: str = os.getenv("LATEX_AZURE_OPENAI_DEPLOYMENT_NAME", "")

    # Direct OpenAI API key (second priority)
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")

    # Replit-managed OpenAI proxy (fallback)
    ai_integrations_openai_base_url: str = os.getenv("AI_INTEGRATIONS_OPENAI_BASE_URL", "")
    ai_integrations_openai_api_key: str = os.getenv("AI_INTEGRATIONS_OPENAI_API_KEY", "")

    openai_model: str = "gpt-4o"
    tts_deployment: str = os.getenv("LATEX_AZURE_TTS_DEPLOYMENT_NAME", "gpt-audio-1.5")

    @property
    def use_azure(self) -> bool:
        """True when all three Azure vars are present."""
        return bool(
            self.latex_azure_openai_endpoint
            and self.latex_azure_openai_api_key
            and self.latex_azure_openai_deployment_name
        )

    @property
    def effective_openai_api_key(self) -> str:
        if self.use_azure:
            return self.latex_azure_openai_api_key
        return self.openai_api_key or self.ai_integrations_openai_api_key or "placeholder"

    @property
    def effective_openai_base_url(self) -> Optional[str]:
        if self.use_azure:
            # Strip trailing /responses or /chat/completions so the SDK appends correctly
            ep = self.latex_azure_openai_endpoint
            for suffix in ("/responses", "/chat/completions"):
                if ep.rstrip("/").endswith(suffix):
                    ep = ep.rstrip("/")[: -len(suffix)]
            return ep.rstrip("/")
        if self.openai_api_key:
            return None
        return self.ai_integrations_openai_base_url or None

    @property
    def effective_model(self) -> str:
        """When using Azure, the deployment name IS the model identifier."""
        if self.use_azure:
            return self.latex_azure_openai_deployment_name
        return self.openai_model

    # Legacy Azure OpenAI fields — kept so existing code that reads them doesn't break
    azure_openai_endpoint: str = ""
    azure_openai_api_key: str = ""
    azure_openai_deployment_gpt4o: str = "gpt-4o"
    azure_openai_deployment: str = "gpt-4o"
    azure_openai_api_version: str = "2024-02-01"

    # PostgreSQL (replaces Cosmos DB)
    database_url: str = os.getenv("DATABASE_URL", "")

    # Cosmos DB fields — kept as no-ops so Settings() doesn't fail
    cosmos_endpoint: str = ""
    cosmos_key: str = ""
    cosmos_database: str = "neurofocus"
    cosmos_container_preferences: str = "user_preferences"
    cosmos_container_sessions: str = "sessions"
    cosmos_container_conversations: str = "conversations"
    cosmos_container_documents: str = "documents"
    cosmos_container_user_memory: str = "user_memory"
    cosmos_container_learned_patterns: str = "learned_patterns"
    cosmos_container_tasks: str = "tasks"

    # Azure Document Intelligence (real service — kept)
    # Reads AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT / AZURE_DOCUMENT_INTELLIGENCE_KEY
    # and also the shorter DOC_INTELLIGENCE_ENDPOINT / DOC_INTELLIGENCE_KEY aliases.
    doc_intelligence_endpoint: Optional[str] = None
    doc_intelligence_key: Optional[str] = None
    azure_document_intelligence_endpoint: Optional[str] = None
    azure_document_intelligence_key: Optional[str] = None

    @property
    def effective_doc_intelligence_endpoint(self) -> Optional[str]:
        return self.azure_document_intelligence_endpoint or self.doc_intelligence_endpoint

    @property
    def effective_doc_intelligence_key(self) -> Optional[str]:
        return self.azure_document_intelligence_key or self.doc_intelligence_key

    # Azure Content Safety — no-op adapter, but fields kept for compat
    content_safety_endpoint: Optional[str] = None
    content_safety_key: Optional[str] = None

    # Blob Storage — no-op adapter
    blob_connection_string: Optional[str] = None
    blob_container_name: str = "documents"

    # App Insights — no-op
    app_insights_connection_string: Optional[str] = None

    # Key Vault — no-op
    keyvault_url: Optional[str] = None

    # App
    allowed_origins: str = os.getenv("ALLOWED_ORIGINS", "*")

    @property
    def origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",")]

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()
