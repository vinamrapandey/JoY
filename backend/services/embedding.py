from __future__ import annotations
"""Multi-provider embedding service (Jina, Gemini, OpenAI) with BYOK support."""

import logging
from httpx import Timeout
from openai import AsyncOpenAI
from config import get_settings
from middleware.byok import BYOKKeys

logger = logging.getLogger(__name__)


def _normalize_dims(vec: list[float], dims: int = 1536) -> list[float]:
    if len(vec) < dims:
        vec = vec + [0.0] * (dims - len(vec))
    elif len(vec) > dims:
        vec = vec[:dims]
    return vec


def has_embedding_credentials(byok: BYOKKeys | None = None) -> bool:
    settings = get_settings()
    return bool(
        (byok.jina_api_key if byok else "")
        or settings.jina_api_key
        or (byok.gemini_api_key if byok else "")
        or settings.gemini_api_key
        or (byok.openai_api_key if byok else "")
        or settings.openai_api_key
    )


async def get_embedding(text: str, byok: BYOKKeys | None = None) -> list[float]:
    """Generate a 1536-dim embedding vector using Jina, Gemini, or OpenAI."""
    settings = get_settings()
    text = text[:8000]

    jina_key = (byok.jina_api_key if byok else "") or settings.jina_api_key
    gemini_key = (byok.gemini_api_key if byok else "") or settings.gemini_api_key
    openai_key = (byok.openai_api_key if byok else "") or settings.openai_api_key

    pref = settings.embedding_provider
    timeout = Timeout(connect=10.0, read=60.0, write=10.0, pool=5.0)

    candidates: list[tuple[str, str, str, str]] = []
    if jina_key:
        candidates.append(("jina", jina_key, "https://api.jina.ai/v1", "jina-embeddings-v3"))
    if gemini_key:
        candidates.append(
            ("gemini", gemini_key, "https://generativelanguage.googleapis.com/v1beta/openai/", settings.gemini_embedding_model)
        )
    if openai_key:
        candidates.append(("openai", openai_key, "https://api.openai.com/v1", settings.openai_embedding_model))

    if pref != "auto":
        candidates.sort(key=lambda item: 0 if item[0] == pref else 1)

    if not candidates:
        raise RuntimeError("No embedding API key configured (Jina, Gemini, or OpenAI).")

    last_exc: Exception | None = None
    for name, api_key, base_url, model in candidates:
        try:
            client = AsyncOpenAI(api_key=api_key, base_url=base_url, timeout=timeout, max_retries=2)
            resp = await client.embeddings.create(input=text, model=model)
            return _normalize_dims(list(resp.data[0].embedding))
        except Exception as exc:
            last_exc = exc
            logger.warning("Embedding provider %s failed: %s", name, exc)

    assert last_exc is not None
    raise last_exc
