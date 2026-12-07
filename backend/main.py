from __future__ import annotations
"""JoY Journal — AI-Assisted Personal Reflection Platform."""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from config import get_settings
from database import async_session, init_db
from routes.auth import limiter, router as auth_router
from routes.entries import router as entries_router
from routes.ideas import router as ideas_router
from routes.journal_chat import router as journal_chat_router
from routes.media import router as media_router
from routes.profile import router as profile_router
from routes.prompts import router as prompts_router
from routes.reflections import router as reflections_router
from routes.scans import router as scans_router
from services.monitoring import is_monitoring_enabled
from services.prompt_service import ensure_prompts_seeded
from services.semantic_cache import cleanup_expired_cache

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ARG001
    logger.info("Starting JoY Journal API...")
    if is_monitoring_enabled():
        logger.info("AI tracing enabled -> project: %s", settings.langchain_project)
    else:
        logger.info("Privacy mode active: AI external tracing disabled by default.")

    await init_db()
    async with async_session() as db:
        await ensure_prompts_seeded(db)
    await cleanup_expired_cache()
    yield
    logger.info("JoY Journal API shutting down")


app = FastAPI(
    title=settings.app_name,
    description="Private prompt-based journaling and personal reflection platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

allowed_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
for mobile_origin in ("http://localhost", "https://localhost", "capacitor://localhost"):
    if mobile_origin not in allowed_origins:
        allowed_origins.append(mobile_origin)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-Groq-Key",
        "X-Gemini-Key",
        "X-OpenAI-Key",
        "X-Jina-Key",
        "X-Sarvam-Key",
    ],
)

app.include_router(auth_router)
app.include_router(profile_router, prefix="/api")
app.include_router(prompts_router, prefix="/api")
app.include_router(entries_router, prefix="/api")
app.include_router(media_router, prefix="/api")
app.include_router(reflections_router, prefix="/api")
app.include_router(journal_chat_router, prefix="/api")
app.include_router(ideas_router, prefix="/api")
app.include_router(scans_router, prefix="/api")


@app.get("/")
async def root():
    return {"name": settings.app_name, "version": "1.0.0", "docs": "/docs"}


@app.get("/health")
async def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
