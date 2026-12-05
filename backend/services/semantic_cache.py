from __future__ import annotations
"""Semantic cache — strictly user-scoped cache using pgvector."""

import logging
import uuid as _uuid
from datetime import datetime, timedelta, timezone
from sqlalchemy import text

from config import get_settings
from database import async_session
from services.embedding import get_embedding

settings = get_settings()
logger = logging.getLogger(__name__)


async def get_cached_response(
    query: str,
    cache_key: str,
    user_id: str | None = None,
    bypass_cache: bool = False,
) -> str | None:
    """Check cache for a semantically similar query strictly scoped to user_id."""
    if bypass_cache or not user_id:
        return None

    try:
        query_embedding = await get_embedding(query)
        params = {
            "emb": str(query_embedding),
            "key": cache_key,
            "uid": user_id,
            "threshold": settings.cache_similarity_threshold,
        }
        sql = """
            SELECT id, response,
                   1 - (query_embedding <=> CAST(:emb AS vector)) AS similarity
            FROM semantic_cache
            WHERE cache_key = :key
              AND user_id = CAST(:uid AS uuid)
              AND expires_at > NOW()
              AND 1 - (query_embedding <=> CAST(:emb AS vector)) >= :threshold
            ORDER BY query_embedding <=> CAST(:emb AS vector)
            LIMIT 1
        """

        async with async_session() as db:
            result = await db.execute(text(sql), params)
            row = result.first()
            if row:
                cache_id, response, _ = row
                await db.execute(
                    text("UPDATE semantic_cache SET hit_count = hit_count + 1 WHERE id = CAST(:id AS uuid)"),
                    {"id": str(cache_id)},
                )
                await db.commit()
                return response
        return None
    except Exception as exc:
        logger.warning("[SemanticCache] ERROR on get: %s", exc)
        return None


async def set_cached_response(
    query: str,
    response: str,
    cache_key: str,
    user_id: str | None = None,
    ttl_hours: int = 24,
) -> None:
    """Store a response in the semantic cache strictly scoped to user_id."""
    if not user_id:
        return

    try:
        query_embedding = await get_embedding(query)
        expires_at = datetime.now(timezone.utc) + timedelta(hours=ttl_hours)
        entry_id = str(_uuid.uuid4())
        params = {
            "id": entry_id,
            "key": cache_key,
            "query": query[:1000],
            "emb": str(query_embedding),
            "response": response,
            "uid": user_id,
            "expires": expires_at,
            "now": datetime.now(timezone.utc),
        }
        async with async_session() as db:
            await db.execute(
                text(
                    """
                    INSERT INTO semantic_cache
                    (id, cache_key, query_text, query_embedding, response, user_id, hit_count, created_at, expires_at)
                    VALUES (CAST(:id AS uuid), :key, :query, CAST(:emb AS vector), :response, CAST(:uid AS uuid), 0, :now, :expires)
                    """
                ),
                params,
            )
            await db.commit()
    except Exception as exc:
        logger.warning("[SemanticCache] ERROR on set: %s", exc)


async def cleanup_expired_cache() -> int:
    """Delete expired cache entries."""
    try:
        async with async_session() as db:
            result = await db.execute(text("DELETE FROM semantic_cache WHERE expires_at <= NOW()"))
            await db.commit()
            return result.rowcount or 0
    except Exception as exc:
        logger.warning("[SemanticCache] ERROR on cleanup: %s", exc)
        return 0
