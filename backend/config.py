from __future__ import annotations
"""JoY Journal configuration — loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../.env"), env_file_encoding="utf-8", extra="ignore")

    # App
    app_name: str = "JoY Journal"
    backend_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database
    database_url: str = ""

    # Embedding provider: "auto" | "jina" | "gemini" | "openai"
    embedding_provider: str = "auto"

    # LLM provider & keys (BYOK headers override these per request)
    llm_provider: str = "auto"
    openai_api_key: str = ""
    openai_embedding_model: str = "text-embedding-3-small"
    openai_llm_model: str = "gpt-4o-mini"

    gemini_api_key: str = ""
    gemini_embedding_model: str = "text-embedding-004"
    gemini_llm_model: str = "gemini-2.0-flash"

    groq_api_key: str = ""
    sarvam_api_key: str = ""
    jina_api_key: str = ""

    # LLM Model Routing
    llm_english_primary: str = "llama-3.3-70b-versatile"
    llm_english_fallback: str = "llama-3.1-8b-instant"
    llm_indic_primary: str = "gemini-2.0-flash"
    llm_indic_fallback: str = "sarvam-2b"

    # Auth
    firebase_project_id: str = ""
    # Strictly opt-in for local development before Firebase is configured.
    # NEVER set true in production.
    dev_auth_bypass: bool = False

    # Object Storage ("local" | "s3")
    storage_backend: str = "local"
    local_storage_dir: str = "./storage/media"
    s3_bucket: str = ""
    s3_region: str = "auto"
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    max_upload_bytes: int = 10 * 1024 * 1024  # 10 MB

    # Semantic Cache (strictly user-scoped)
    cache_similarity_threshold: float = 0.85
    cache_ttl_rag_hours: int = 6

    # Privacy & Telemetry (off by default for private journal entries)
    enable_ai_tracing: bool = False
    langchain_tracing_v2: str = "false"
    langchain_api_key: str = ""
    langchain_project: str = "JoY-Journal"
    langchain_endpoint: str = "https://api.smith.langchain.com"


@lru_cache
def get_settings() -> Settings:
    return Settings()
