from __future__ import annotations
"""Prompt recommendation routes."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import CurrentUser
from middleware.byok import BYOKKeys, CurrentBYOK
from models import JournalingProfile, PromptTemplate, User
from schemas import PromptOut, PromptRecommendRequest
from services.prompt_service import ensure_prompts_seeded, recommend_prompt

router = APIRouter(prefix="/prompts", tags=["prompts"])


@router.post("/recommend", response_model=PromptOut)
async def get_recommended_prompt(
    body: PromptRecommendRequest,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """Recommend a journaling prompt by mood, intensity, and available time."""
    res = await db.execute(select(JournalingProfile).where(JournalingProfile.user_id == current_user.id))
    profile = res.scalar_one_or_none()
    return await recommend_prompt(
        db=db,
        profile=profile,
        mood=body.mood,
        intensity=body.intensity,
        available_minutes=body.available_minutes,
        exclude_prompt_ids=body.exclude_prompt_ids,
        use_ai=body.use_ai,
        byok=byok,
    )


@router.get("/templates", response_model=list[PromptOut])
async def list_prompt_templates(
    intensity: str | None = None,
    current_user: User = CurrentUser,  # noqa: ARG001 — requires auth
    db: AsyncSession = Depends(get_db),
):
    """List curated prompt templates."""
    await ensure_prompts_seeded(db)
    query = select(PromptTemplate).where(PromptTemplate.is_active == True)  # noqa: E712
    if intensity:
        query = query.where(PromptTemplate.intensity == intensity)
    res = await db.execute(query.order_by(PromptTemplate.intensity, PromptTemplate.time_bucket_mins))
    rows = res.scalars().all()
    return [
        PromptOut(
            id=r.id,
            text=r.text,
            intensity=r.intensity,
            time_bucket_mins=r.time_bucket_mins,
            category=r.category,
            source="curated",
        )
        for r in rows
    ]
