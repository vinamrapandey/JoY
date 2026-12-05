from __future__ import annotations
"""Journaling profile & onboarding questionnaire routes."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import CurrentUser
from models import JournalingProfile, User
from schemas import JournalingProfileIn, JournalingProfileOut

router = APIRouter(prefix="/profile", tags=["profile"])


async def get_or_create_profile(db: AsyncSession, user: User) -> JournalingProfile:
    result = await db.execute(select(JournalingProfile).where(JournalingProfile.user_id == user.id))
    profile = result.scalar_one_or_none()
    if not profile:
        profile = JournalingProfile(user_id=user.id)
        db.add(profile)
        await db.flush()
        await db.refresh(profile)
    return profile


@router.get("", response_model=JournalingProfileOut)
async def get_profile(
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Fetch the signed-in user's journaling profile and onboarding status."""
    return await get_or_create_profile(db, current_user)


@router.put("", response_model=JournalingProfileOut)
async def upsert_profile(
    body: JournalingProfileIn,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Save onboarding questionnaire answers and AI/privacy preferences."""
    profile = await get_or_create_profile(db, current_user)
    profile.life_goals = [g.strip() for g in body.life_goals if g.strip()]
    profile.interests = [i.strip() for i in body.interests if i.strip()]
    profile.preferred_prompt_style = body.preferred_prompt_style
    profile.default_intensity = body.default_intensity
    profile.topics_to_avoid = [t.strip() for t in body.topics_to_avoid if t.strip()]
    profile.ai_enabled_by_default = body.ai_enabled_by_default
    profile.onboarded = body.onboarded
    await db.flush()
    await db.refresh(profile)
    return profile
