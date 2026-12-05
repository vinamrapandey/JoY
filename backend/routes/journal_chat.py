from __future__ import annotations
"""Phase 2 optional chat-with-journal routes."""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import CurrentUser
from middleware.byok import BYOKKeys, CurrentBYOK
from models import JournalChatMessage, JournalChatSession, User
from routes.entries import _entry_to_out
from schemas import (
    JournalChatMessageOut,
    JournalChatRequest,
    JournalChatSessionOut,
    JournalChatTurnOut,
)
from services.journal_ai import chat_with_journal

router = APIRouter(prefix="/journal-chat", tags=["journal-chat"])


@router.get("/sessions", response_model=list[JournalChatSessionOut])
async def list_chat_sessions(
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JournalChatSession)
        .where(JournalChatSession.user_id == current_user.id)
        .order_by(JournalChatSession.updated_at.desc())
    )
    return res.scalars().all()


@router.get("/sessions/{session_id}/messages", response_model=list[JournalChatMessageOut])
async def get_chat_messages(
    session_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    sess_res = await db.execute(
        select(JournalChatSession).where(
            JournalChatSession.id == session_id,
            JournalChatSession.user_id == current_user.id,
        )
    )
    if not sess_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Chat session not found")

    res = await db.execute(
        select(JournalChatMessage)
        .where(JournalChatMessage.session_id == session_id)
        .order_by(JournalChatMessage.created_at.asc())
    )
    return res.scalars().all()


@router.post("/message", response_model=JournalChatTurnOut)
async def send_chat_message(
    body: JournalChatRequest,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    session: JournalChatSession | None = None
    if body.session_id:
        res = await db.execute(
            select(JournalChatSession).where(
                JournalChatSession.id == body.session_id,
                JournalChatSession.user_id == current_user.id,
            )
        )
        session = res.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")

    if not session:
        session = JournalChatSession(
            user_id=current_user.id,
            title=body.message.strip()[:80] or "Journal Reflection",
        )
        db.add(session)
        await db.flush()
        await db.refresh(session)

    try:
        reply_msg, cited_entries = await chat_with_journal(
            db=db,
            session=session,
            user_id=current_user.id,
            user_message=body.message,
            byok=byok,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    await db.refresh(session)
    return JournalChatTurnOut(
        session=JournalChatSessionOut.model_validate(session),
        reply=JournalChatMessageOut.model_validate(reply_msg),
        cited_entries=[_entry_to_out(e) for e in cited_entries],
    )


@router.delete("/sessions/{session_id}", status_code=204)
async def delete_chat_session(
    session_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JournalChatSession).where(
            JournalChatSession.id == session_id,
            JournalChatSession.user_id == current_user.id,
        )
    )
    session = res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    await db.delete(session)
    await db.flush()
    return Response(status_code=204)
