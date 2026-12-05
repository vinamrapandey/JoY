from __future__ import annotations
"""Phase 4 physical-to-digital handwriting scan upload & review routes."""

import html
import logging
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from config import get_settings
from database import get_db
from middleware.auth import CurrentUser
from middleware.byok import BYOKKeys, CurrentBYOK
from models import JournalEntry, MediaAttachment, User
from routes.entries import _entry_to_out
from schemas import JournalEntryOut, ScanConfirmRequest
from services.journal_ai import index_entry_embedding
from services.ocr_service import extract_handwriting_from_image
from services.storage import media_storage, sanitize_image_bytes

logger = logging.getLogger(__name__)
settings = get_settings()
router = APIRouter(prefix="/scans", tags=["scans"])


def _text_to_paragraphs(text: str) -> str:
    if not text.strip():
        return "<p></p>"
    paras = [p.strip() for p in text.split("\n\n") if p.strip()]
    return "".join(f"<p>{html.escape(p).replace(chr(10), '<br />')}</p>" for p in paras)


@router.post("/extract", response_model=JournalEntryOut, status_code=201)
async def upload_and_extract_scan(
    file: UploadFile = File(...),
    language_hint: str = Form("auto"),
    allow_ai_processing: bool = Form(False),
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """Upload a physical journal page photo, preserve original scan, and extract handwriting."""
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Scan exceeds maximum upload size")

    try:
        clean_bytes, mime_type, ext = sanitize_image_bytes(raw_bytes, file.content_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    storage_key = media_storage.save_bytes(current_user.id, clean_bytes, ext, mime_type)

    ocr = await extract_handwriting_from_image(
        image_bytes=clean_bytes,
        mime_type=mime_type,
        language_hint=language_hint,
        byok=byok,
    )

    entry = JournalEntry(
        user_id=current_user.id,
        entry_date=datetime.now(timezone.utc).date(),
        title=f"Scanned Journal ({datetime.now(timezone.utc).date().isoformat()})",
        content=_text_to_paragraphs(ocr.extracted_text),
        source_type="scan",
        ocr_status=ocr.status,
        ocr_raw_text=ocr.extracted_text,
        ocr_unclear_notes=ocr.unclear_notes,
        allow_ai_processing=allow_ai_processing,
    )
    db.add(entry)
    await db.flush()

    attachment = MediaAttachment(
        user_id=current_user.id,
        entry_id=entry.id,
        storage_key=storage_key,
        original_filename=(file.filename or f"scan{ext}")[:255],
        mime_type=mime_type,
        size_bytes=len(clean_bytes),
        role="scan_original",
    )
    db.add(attachment)
    await db.flush()

    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry.id)
    )
    return _entry_to_out(res.scalar_one())


@router.post("/{entry_id}/confirm", response_model=JournalEntryOut)
async def confirm_scanned_entry(
    entry_id: UUID,
    body: ScanConfirmRequest,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """Save manually corrected OCR transcription and mark ocr_status='reviewed'."""
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id)
    )
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Scanned journal entry not found")

    if body.entry_date is not None:
        entry.entry_date = body.entry_date
    entry.title = body.title.strip() or entry.title
    entry.content = body.content
    entry.mood = body.mood
    entry.mood_intensity = body.mood_intensity
    entry.allow_ai_processing = body.allow_ai_processing
    entry.ocr_status = "reviewed"

    if entry.allow_ai_processing:
        try:
            await index_entry_embedding(db, entry, byok=byok)
        except Exception as exc:
            logger.warning("Best-effort embedding skipped on scan confirm: %s", exc)
    else:
        entry.embedding = None

    await db.flush()
    res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.id == entry.id)
    )
    return _entry_to_out(res.scalar_one())
