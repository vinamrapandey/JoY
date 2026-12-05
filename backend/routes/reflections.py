from __future__ import annotations
"""Phase 2 reflection report and mood analytics routes."""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import CurrentUser
from middleware.byok import BYOKKeys, CurrentBYOK
from models import JournalingProfile, ReflectionReport, User
from schemas import MoodStatsOut, ReflectionGenerateRequest, ReflectionReportOut
from services.journal_ai import compute_mood_stats, generate_period_reflection

router = APIRouter(prefix="/reflections", tags=["reflections"])


@router.get("/mood-stats", response_model=MoodStatsOut)
async def get_mood_stats(
    days: int = Query(30, ge=7, le=365),
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Deterministic mood frequency & intensity analytics (requires zero AI)."""
    return await compute_mood_stats(db, current_user.id, days=days)


@router.get("", response_model=list[ReflectionReportOut])
async def list_reflections(
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ReflectionReport)
        .where(ReflectionReport.user_id == current_user.id)
        .order_by(ReflectionReport.created_at.desc())
    )
    return res.scalars().all()


@router.post("/generate", response_model=ReflectionReportOut, status_code=201)
async def create_reflection_report(
    body: ReflectionGenerateRequest,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    if body.period_end < body.period_start:
        raise HTTPException(status_code=400, detail="period_end must be on or after period_start")

    prof_res = await db.execute(select(JournalingProfile).where(JournalingProfile.user_id == current_user.id))
    profile = prof_res.scalar_one_or_none()

    try:
        report = await generate_period_reflection(
            db=db,
            user_id=current_user.id,
            period_start=body.period_start,
            period_end=body.period_end,
            period_type=body.period_type,
            profile=profile,
            byok=byok,
        )
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return report


@router.delete("/{report_id}", status_code=204)
async def delete_reflection_report(
    report_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ReflectionReport).where(
            ReflectionReport.id == report_id,
            ReflectionReport.user_id == current_user.id,
        )
    )
    report = res.scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=404, detail="Reflection report not found")
    await db.delete(report)
    await db.flush()
    return Response(status_code=204)
