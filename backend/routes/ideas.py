from __future__ import annotations
"""Phase 3 Idea Boards CRUD, card links, and optional AI brainstorming routes."""

import json
import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from middleware.auth import CurrentUser
from middleware.byok import BYOKKeys, CurrentBYOK
from models import IdeaBoard, IdeaCard, IdeaConnection, JournalEntry, User
from schemas import (
    BrainstormRequest,
    BrainstormResponse,
    BrainstormSparkOut,
    IdeaBoardCreate,
    IdeaBoardDetailOut,
    IdeaBoardOut,
    IdeaBoardUpdate,
    IdeaCardCreate,
    IdeaCardOut,
    IdeaCardUpdate,
    IdeaConnectionCreate,
    IdeaConnectionOut,
)
from services.llm import has_llm_credentials, llm_complete

router = APIRouter(prefix="/boards", tags=["idea-boards"])


async def _get_owned_board(
    db: AsyncSession,
    board_id: UUID,
    user_id: UUID,
    with_children: bool = False,
) -> IdeaBoard:
    stmt = select(IdeaBoard).where(IdeaBoard.id == board_id, IdeaBoard.user_id == user_id)
    if with_children:
        stmt = stmt.options(selectinload(IdeaBoard.cards), selectinload(IdeaBoard.connections))
    res = await db.execute(stmt)
    board = res.scalar_one_or_none()
    if not board:
        raise HTTPException(status_code=404, detail="Idea board not found")
    return board


async def _validate_linked_entry(db: AsyncSession, entry_id: UUID | None, user_id: UUID) -> None:
    if entry_id is None:
        return
    res = await db.execute(
        select(JournalEntry.id).where(JournalEntry.id == entry_id, JournalEntry.user_id == user_id)
    )
    if not res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Linked journal entry not found")


@router.get("", response_model=list[IdeaBoardOut])
async def list_boards(
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(IdeaBoard)
        .where(IdeaBoard.user_id == current_user.id)
        .order_by(IdeaBoard.updated_at.desc())
    )
    return res.scalars().all()


@router.post("", response_model=IdeaBoardDetailOut, status_code=201)
async def create_board(
    body: IdeaBoardCreate,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    board = IdeaBoard(
        user_id=current_user.id,
        title=body.title.strip(),
        description=body.description.strip(),
    )
    db.add(board)
    await db.flush()
    return await _get_owned_board(db, board.id, current_user.id, with_children=True)


@router.get("/{board_id}", response_model=IdeaBoardDetailOut)
async def get_board(
    board_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    return await _get_owned_board(db, board_id, current_user.id, with_children=True)


@router.patch("/{board_id}", response_model=IdeaBoardOut)
async def update_board(
    board_id: UUID,
    body: IdeaBoardUpdate,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    board = await _get_owned_board(db, board_id, current_user.id)
    if body.title is not None:
        board.title = body.title.strip()
    if body.description is not None:
        board.description = body.description.strip()
    await db.flush()
    await db.refresh(board)
    return board


@router.delete("/{board_id}", status_code=204)
async def delete_board(
    board_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    board = await _get_owned_board(db, board_id, current_user.id)
    await db.delete(board)
    await db.flush()
    return Response(status_code=204)


@router.post("/{board_id}/cards", response_model=IdeaCardOut, status_code=201)
async def create_card(
    board_id: UUID,
    body: IdeaCardCreate,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    await _get_owned_board(db, board_id, current_user.id)
    await _validate_linked_entry(db, body.linked_entry_id, current_user.id)

    card = IdeaCard(
        board_id=board_id,
        user_id=current_user.id,
        title=body.title.strip(),
        content=body.content,
        category=body.category.strip() or "general",
        color=body.color,
        pos_x=body.pos_x,
        pos_y=body.pos_y,
        linked_entry_id=body.linked_entry_id,
    )
    db.add(card)
    await db.flush()
    await db.refresh(card)
    return card


@router.patch("/{board_id}/cards/{card_id}", response_model=IdeaCardOut)
async def update_card(
    board_id: UUID,
    card_id: UUID,
    body: IdeaCardUpdate,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(IdeaCard).where(
            IdeaCard.id == card_id,
            IdeaCard.board_id == board_id,
            IdeaCard.user_id == current_user.id,
        )
    )
    card = res.scalar_one_or_none()
    if not card:
        raise HTTPException(status_code=404, detail="Idea card not found")

    if body.linked_entry_id is not None:
        await _validate_linked_entry(db, body.linked_entry_id, current_user.id)
        card.linked_entry_id = body.linked_entry_id
    if body.title is not None:
        card.title = body.title.strip()
    if body.content is not None:
        card.content = body.content
    if body.category is not None:
        card.category = body.category.strip() or "general"
    if body.color is not None:
        card.color = body.color
    if body.pos_x is not None:
        card.pos_x = body.pos_x
    if body.pos_y is not None:
        card.pos_y = body.pos_y

    await db.flush()
    await db.refresh(card)
    return card


@router.delete("/{board_id}/cards/{card_id}", status_code=204)
async def delete_card(
    board_id: UUID,
    card_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(IdeaCard).where(
            IdeaCard.id == card_id,
            IdeaCard.board_id == board_id,
            IdeaCard.user_id == current_user.id,
        )
    )
    card = res.scalar_one_or_none()
    if not card:
        raise HTTPException(status_code=404, detail="Idea card not found")
    await db.delete(card)
    await db.flush()
    return Response(status_code=204)


@router.post("/{board_id}/connections", response_model=IdeaConnectionOut, status_code=201)
async def create_connection(
    board_id: UUID,
    body: IdeaConnectionCreate,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    if body.source_card_id == body.target_card_id:
        raise HTTPException(status_code=400, detail="Cannot connect a card to itself")

    await _get_owned_board(db, board_id, current_user.id)
    res = await db.execute(
        select(IdeaCard.id).where(
            IdeaCard.board_id == board_id,
            IdeaCard.user_id == current_user.id,
            IdeaCard.id.in_([body.source_card_id, body.target_card_id]),
        )
    )
    if len(res.scalars().all()) != 2:
        raise HTTPException(status_code=404, detail="One or both idea cards not found on this board")

    conn = IdeaConnection(
        board_id=board_id,
        user_id=current_user.id,
        source_card_id=body.source_card_id,
        target_card_id=body.target_card_id,
        label=body.label,
    )
    db.add(conn)
    await db.flush()
    await db.refresh(conn)
    return conn


@router.delete("/{board_id}/connections/{connection_id}", status_code=204)
async def delete_connection(
    board_id: UUID,
    connection_id: UUID,
    current_user: User = CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(IdeaConnection).where(
            IdeaConnection.id == connection_id,
            IdeaConnection.board_id == board_id,
            IdeaConnection.user_id == current_user.id,
        )
    )
    conn = res.scalar_one_or_none()
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    await db.delete(conn)
    await db.flush()
    return Response(status_code=204)


@router.post("/{board_id}/brainstorm", response_model=BrainstormResponse)
async def brainstorm_ideas(
    board_id: UUID,
    body: BrainstormRequest,
    current_user: User = CurrentUser,
    byok: BYOKKeys = CurrentBYOK,
    db: AsyncSession = Depends(get_db),
):
    """Suggest 3 creative idea sparks based strictly on this board's cards (not private entries)."""
    if not has_llm_credentials(byok):
        raise HTTPException(
            status_code=400,
            detail="No AI provider key configured. Add one in Settings -> AI Keys (BYOK).",
        )

    board = await _get_owned_board(db, board_id, current_user.id, with_children=True)
    card_lines = "\n".join(f"- [{c.category}] {c.title}: {c.content[:200]}" for c in board.cards[:25])

    prompt = (
        "You are a creative brainstorming partner.\n"
        f"Board title: {board.title}\n"
        f"Board description: {board.description}\n"
        f"User focus: {body.focus or 'expand with fresh angles'}\n"
        f"Existing cards:\n{card_lines or '(none yet)'}\n\n"
        "Propose exactly 3 distinct, actionable idea sparks as a JSON array:\n"
        '[{"title": "...", "content": "...", "category": "..."}]\n'
        "Return ONLY the JSON array."
    )

    raw = await llm_complete(prompt, max_tokens=500, byok=byok)
    sparks: list[BrainstormSparkOut] = []
    try:
        cleaned = raw.strip()
        match = re.search(r"\[.*\]", cleaned, re.DOTALL)
        if match:
            cleaned = match.group(0)
        parsed = json.loads(cleaned)
        if isinstance(parsed, list):
            for item in parsed[:3]:
                sparks.append(
                    BrainstormSparkOut(
                        title=str(item.get("title") or "New Idea")[:200],
                        content=str(item.get("content") or ""),
                        category=str(item.get("category") or "spark")[:60],
                    )
                )
    except Exception:
        sparks = [BrainstormSparkOut(title="Brainstorm Spark", content=raw[:500], category="spark")]

    return BrainstormResponse(sparks=sparks)
