from __future__ import annotations
"""Authenticated media upload and retrieval routes for journal images."""

from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import get_settings
from database import get_db
from middleware.auth import CurrentUser
from models import JournalEntry, MediaAttachment, User
from schemas import MediaAttachmentOut
from services.storage import media_storage, sanitize_image_bytes

router = APIRouter(prefix="/media", tags=["media"])
settings = get_settings()


def _to_media_out(att: MediaAttachment) -> MediaAttachmentOut:
    return MediaAttachmentOut(
        id=att.id,
        entry_id=att.entry_id,
        original_filename=att.original_filename,
        mime_type=att.mime_type,
        size_bytes=att.size_bytes,
        role=att.role,
        url=f"/api/media/{att.id}",
        created_at=att.created_at,
    )


@router.post("", response_model=MediaAttachmentOut, status_code=201)
async def upload_media(
    file: UploadFile = File(...),
    entry_id: UUID | None = Form(None),
    role: str = Form("entry_image"),
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Upload a journal image, strip EXIF metadata, and store privately."""
    if role not in ("entry_image", "scan_original"):
        raise HTTPException(status_code=400, detail="Invalid media role")

    if entry_id is not None:
        entry_res = await db.execute(
            select(JournalEntry).where(JournalEntry.id == entry_id, JournalEntry.user_id == current_user.id)
        )
        if not entry_res.scalar_one_or_none():
            raise HTTPException(status_code=404, detail="Journal entry not found")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Image exceeds maximum upload size")

    try:
        clean_bytes, mime_type, ext = sanitize_image_bytes(raw_bytes, file.content_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    storage_key = media_storage.save_bytes(current_user.id, clean_bytes, ext, mime_type)
    attachment = MediaAttachment(
        user_id=current_user.id,
        entry_id=entry_id,
        storage_key=storage_key,
        original_filename=(file.filename or f"image{ext}")[:255],
        mime_type=mime_type,
        size_bytes=len(clean_bytes),
        role=role,
    )
    db.add(attachment)
    await db.flush()
    await db.refresh(attachment)
    return _to_media_out(attachment)


@router.get("/{media_id}")
async def download_media(
    media_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Serve a private media attachment only to its authenticated owner."""
    res = await db.execute(
        select(MediaAttachment).where(
            MediaAttachment.id == media_id,
            MediaAttachment.user_id == current_user.id,
        )
    )
    attachment = res.scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Media not found")

    try:
        content = media_storage.read_bytes(attachment.storage_key)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Stored media file missing")

    return Response(
        content=content,
        media_type=attachment.mime_type,
        headers={"Cache-Control": "private, max-age=3600"},
    )


@router.delete("/{media_id}", status_code=204)
async def delete_media(
    media_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Permanently delete a media attachment and its stored object."""
    res = await db.execute(
        select(MediaAttachment).where(
            MediaAttachment.id == media_id,
            MediaAttachment.user_id == current_user.id,
        )
    )
    attachment = res.scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Media not found")

    media_storage.delete(attachment.storage_key)
    await db.delete(attachment)
    await db.flush()
    return Response(status_code=204)
