from __future__ import annotations
"""Journal entry CRUD, semantic search, follow-up questions, voice transcription, and export."""

import json
import logging
from datetime import date, datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from middleware.auth import CurrentUser
from middleware.byok import BYOKKeys, CurrentBYOK
from models import JournalEntry, JournalingProfile, MediaAttachment, User
from routes.media import _to_media_out
from schemas import (
    FollowupQuestionsOut,
    JournalEntryCreate,
    JournalEntryOut,
    JournalEntryUpdate,
    SemanticSearchResponse,
    SemanticSearchResultOut,
)
from services.journal_ai import (
    generate_followup_questions,
    index_entry_embedding,
    search_entries_semantic,
)
from services.storage import media_storage
from services.transcription import transcribe_audio_file

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/entries", tags=["entries"])


def _entry_to_out(entry: JournalEntry) -> JournalEntryOut:
    return JournalEntryOut(
        id=entry.id,
        entry_date=entry.entry_date,
        title=entry.title,
        content=entry.content,
        mood=entry.mood,
        mood_intensity=entry.mood_intensity,
        mood_note=entry.mood_note,
        prompt_id=entry.prompt_id,
        prompt_text_snapshot=entry.prompt_text_snapshot,
        question_intensity=entry.question_intensity,
        available_minutes=entry.available_minutes,
        writing_duration_sec=entry.writing_duration_sec,
        source_type=entry.source_type,
        ocr_status=entry.ocr_status,
        ocr_raw_text=entry.ocr_raw_text,
        ocr_unclear_notes=entry.ocr_unclear_notes or [],
        allow_ai_processing=entry.allow_ai_processing,
        followup_questions=entry.followup_questions or [],
        attachments=[_to_media_out(a) for a in (entry.attachments or [])],
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )


async def _attach_media_ids(
    db: AsyncSession,
    user_id: UUID,
    entry_id: UUID,
    media_ids: list[UUID],
) -> None:
    if not media_ids:
        return
    res = await db.execute(
        select(MediaAttachment).where(
            MediaAttachment.id.in_(media_ids),
            MediaAttachment.user_id == user_id,
        )
    )
    attachments = res.scalars().all()
    if len(attachments) != len(set(media_ids)):
        raise HTTPException(status_code=404, detail="One or more media attachments were not found")
    for att in attachments:
        att.entry_id = entry_id


@router.post("", response_model=JournalEntryOut, status_code=201)
async def create_entry(
    body: JournalEntryCreate,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """Create a private journal entry. AI runs only if user explicitly enabled consent."""
    entry = JournalEntry(
        user_id=current_user.id,
        entry_date=body.entry_date or datetime.now(timezone.utc).date(),
        title=body.title.strip(),
        content=body.content,
        mood=body.mood,
        mood_intensity=body.mood_intensity,
        mood_note=body.mood_note,
        prompt_id=body.prompt_id,
        prompt_text_snapshot=body.prompt_text_snapshot,
        question_intensity=body.question_intensity,
        available_minutes=body.available_minutes,
        writing_duration_sec=body.writing_duration_sec,
        source_type=body.source_type,
        allow_ai_processing=body.allow_ai_processing,
    )
    db.add(entry)
    await db.flush()

    await _attach_media_ids(db, current_user.id, entry.id, body.media_ids)
    if entry.allow_ai_processing:
        try:
            await index_entry_embedding(db, entry, byok=byok)
        except Exception as exc:
            logger.warning("Best-effort embedding skipped on create: %s", exc)
    await db.flush()

    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry.id)
    )
    return _entry_to_out(res.scalar_one())


@router.post("/transcribe")
async def transcribe_voice_snippet(
    audio: UploadFile = File(...),
    current_user: User = CurrentUser,  # noqa: ARG001
    byok: BYOKKeys = CurrentBYOK,
):
    """Transcribe a voice journal snippet without persisting raw audio."""
    try:
        transcript_text, lang = await transcribe_audio_file(
            audio.file,
            audio.filename or "voice.webm",
            byok=byok,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Audio transcription failed: {exc}")
    if not transcript_text or not transcript_text.strip():
        raise HTTPException(status_code=400, detail="Audio was empty or unclear")
    return {"transcript": transcript_text.strip(), "language": lang}


@router.get("", response_model=list[JournalEntryOut])
async def list_entries(
    mood: str | None = Query(None),
    intensity: str | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    q: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """List the signed-in user's journal entries ordered by entry_date descending."""
    stmt = (
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.user_id == current_user.id)
    )
    if mood:
        stmt = stmt.where(JournalEntry.mood == mood)
    if intensity:
        stmt = stmt.where(JournalEntry.question_intensity == intensity)
    if date_from:
        stmt = stmt.where(JournalEntry.entry_date >= date_from)
    if date_to:
        stmt = stmt.where(JournalEntry.entry_date <= date_to)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(JournalEntry.title.ilike(pattern) | JournalEntry.content.ilike(pattern))

    stmt = stmt.order_by(JournalEntry.entry_date.desc(), JournalEntry.created_at.desc()).offset(skip).limit(limit)
    res = await db.execute(stmt)
    return [_entry_to_out(e) for e in res.scalars().all()]


@router.get("/search/semantic", response_model=SemanticSearchResponse)
async def semantic_search_entries(
    q: str = Query(..., min_length=1),
    top_k: int = Query(8, ge=1, le=25),
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """Search consenting journal entries using hybrid vector + keyword matching."""
    matches, excluded_count = await search_entries_semantic(
        db=db,
        user_id=current_user.id,
        query=q,
        top_k=top_k,
        byok=byok,
    )
    return SemanticSearchResponse(
        query=q,
        results=[SemanticSearchResultOut(entry=_entry_to_out(e), score=score) for e, score in matches],
        excluded_private_count=excluded_count,
    )


@router.get("/export")
async def export_entries(
    format: str = Query("json", pattern="^(json|markdown)$"),
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Export all journal entries owned by the signed-in user."""
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.user_id == current_user.id)
        .order_by(JournalEntry.entry_date.desc(), JournalEntry.created_at.desc())
    )
    entries = res.scalars().all()

    if format == "markdown":
        blocks = ["# My JoY Journal Export\n"]
        for e in entries:
            title = e.title or e.entry_date.isoformat()
            blocks.append(f"## {title} ({e.entry_date.isoformat()})")
            if e.mood:
                blocks.append(f"- **Mood:** {e.mood}")
            if e.question_intensity:
                blocks.append(f"- **Intensity:** {e.question_intensity}")
            if e.prompt_text_snapshot:
                blocks.append(f"- **Prompt:** {e.prompt_text_snapshot}")
            blocks.append("")
            blocks.append(e.content)
            blocks.append("\n---\n")
        return Response(
            content="\n".join(blocks),
            media_type="text/markdown; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="joy-journal-export.md"'},
        )

    payload = [_entry_to_out(e).model_dump(mode="json") for e in entries]
    return Response(
        content=json.dumps(payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="joy-journal-export.json"'},
    )


@router.get("/{entry_id}", response_model=JournalEntryOut)
async def get_entry(
    entry_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id)
    )
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    return _entry_to_out(entry)


@router.patch("/{entry_id}", response_model=JournalEntryOut)
async def update_entry(
    entry_id: UUID,
    body: JournalEntryUpdate,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id)
    )
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")

    if body.entry_date is not None:
        entry.entry_date = body.entry_date
    if body.title is not None:
        entry.title = body.title.strip()
    if body.content is not None:
        entry.content = body.content
    if body.mood is not None:
        entry.mood = body.mood
    if body.mood_intensity is not None:
        entry.mood_intensity = body.mood_intensity
    if body.mood_note is not None:
        entry.mood_note = body.mood_note
    if body.allow_ai_processing is not None:
        entry.allow_ai_processing = body.allow_ai_processing
        if not entry.allow_ai_processing:
            entry.embedding = None
    if body.media_ids is not None:
        await _attach_media_ids(db, current_user.id, entry.id, body.media_ids)

    if entry.allow_ai_processing and (body.content is not None or body.title is not None or body.allow_ai_processing):
        try:
            await index_entry_embedding(db, entry, byok=byok)
        except Exception as exc:
            logger.warning("Best-effort embedding skipped on update: %s", exc)

    await db.flush()
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry.id)
    )
    return _entry_to_out(res.scalar_one())


@router.post("/{entry_id}/followups", response_model=FollowupQuestionsOut)
async def create_entry_followups(
    entry_id: UUID,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """On-demand AI follow-up questions for an entry with AI consent enabled."""
    res = await db.execute(
        select(JournalEntry).where(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id)
    )
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")

    prof_res = await db.execute(select(JournalingProfile).where(JournalingProfile.user_id == current_user.id))
    profile = prof_res.scalar_one_or_none()

    try:
        questions = await generate_followup_questions(db, entry, profile, byok=byok)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return FollowupQuestionsOut(entry_id=entry.id, followup_questions=questions)


@router.delete("/{entry_id}", status_code=204)
async def delete_entry(
    entry_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Permanently delete a journal entry and all associated media objects."""
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id)
    )
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")

    for att in list(entry.attachments):
        media_storage.delete(att.storage_key)

    await db.delete(entry)
    await db.flush()
    return Response(status_code=204)
