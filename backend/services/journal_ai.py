from __future__ import annotations
"""Phase 2 selective AI reflection, mood analytics, semantic search, and journal chat."""

import json
import logging
import math
import re
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from middleware.byok import BYOKKeys
from models import (
    JournalChatMessage,
    JournalChatSession,
    JournalEntry,
    JournalingProfile,
    ReflectionReport,
)
from services.embedding import get_embedding, has_embedding_credentials
from services.llm import has_llm_credentials, llm_complete, llm_complete_with_history

logger = logging.getLogger(__name__)

_TAG_RE = re.compile(r"<[^>]+>")


def _plain_text(html: str) -> str:
    return re.sub(r"\s+", " ", _TAG_RE.sub(" ", html or "")).strip()


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def _keyword_score(query: str, entry: JournalEntry) -> float:
    tokens = [t for t in re.findall(r"\w+", query.lower()) if len(t) >= 2]
    if not tokens:
        return 0.0
    haystack = f"{entry.title} {_plain_text(entry.content)} {entry.mood or ''}".lower()
    hits = sum(1 for tok in tokens if tok in haystack)
    return hits / len(tokens)


async def compute_mood_stats(db: AsyncSession, user_id: UUID, days: int = 30) -> dict:
    """Compute deterministic mood counts, intensity average, and timeline (zero AI)."""
    cutoff = datetime.now(timezone.utc).date() - timedelta(days=days)
    res = await db.execute(
        select(JournalEntry)
        .where(JournalEntry.user_id == user_id, JournalEntry.entry_date >= cutoff)
        .order_by(JournalEntry.entry_date.asc(), JournalEntry.created_at.asc())
    )
    entries = res.scalars().all()

    mood_counter: Counter[str] = Counter()
    intensities: list[int] = []
    total_sec = 0
    timeline: list[dict] = []

    for e in entries:
        total_sec += e.writing_duration_sec or 0
        if e.mood:
            mood_counter[e.mood] += 1
        if e.mood_intensity is not None:
            intensities.append(e.mood_intensity)
        timeline.append(
            {
                "entry_date": e.entry_date,
                "mood": e.mood,
                "mood_intensity": e.mood_intensity,
            }
        )

    avg_intensity = round(sum(intensities) / len(intensities), 2) if intensities else None
    return {
        "days": days,
        "total_entries": len(entries),
        "total_writing_minutes": round(total_sec / 60),
        "avg_mood_intensity": avg_intensity,
        "mood_counts": dict(mood_counter),
        "timeline": timeline,
    }


async def generate_followup_questions(
    db: AsyncSession,
    entry: JournalEntry,
    profile: JournalingProfile | None,
    byok: BYOKKeys | None = None,
) -> list[str]:
    """Generate 2-3 gentle, non-clinical follow-up questions for a consenting entry."""
    if not entry.allow_ai_processing:
        raise PermissionError("AI processing is disabled for this entry.")
    if not has_llm_credentials(byok):
        raise RuntimeError("No LLM API key configured. Add a key in Settings -> AI Keys (BYOK).")

    avoid = ", ".join((profile.topics_to_avoid if profile else [])[:10]) or "none"
    text = _plain_text(entry.content)[:4000]
    prompt = (
        "You are a warm, respectful journaling companion. Read the user's journal entry and offer "
        "2 to 3 gentle, open-ended follow-up questions to help them reflect further.\n"
        f"Mood: {entry.mood or 'unspecified'}.\n"
        f"STRICTLY AVOID these topics: {avoid}.\n"
        "Rules:\n"
        "- Never diagnose, give clinical/medical advice, or act like a therapist.\n"
        "- Keep each question concise (1 sentence), curious, and supportive.\n"
        "- Return ONLY a JSON array of strings, e.g. [\"Question 1?\", \"Question 2?\"]\n\n"
        f"Entry:\n{text}"
    )

    raw = await llm_complete(prompt, max_tokens=300, byok=byok)
    questions: list[str] = []
    try:
        cleaned = raw.strip()
        match = re.search(r"\[.*\]", cleaned, re.DOTALL)
        if match:
            cleaned = match.group(0)
        parsed = json.loads(cleaned)
        if isinstance(parsed, list):
            questions = [str(q).strip() for q in parsed if str(q).strip()][:3]
    except Exception:
        questions = [line.lstrip("-•0123456789. ").strip() for line in raw.splitlines() if "?" in line][:3]

    if not questions:
        questions = ["What part of this experience feels most important to carry forward gently?"]

    entry.followup_questions = questions
    await db.flush()
    return questions


async def index_entry_embedding(
    db: AsyncSession,
    entry: JournalEntry,
    byok: BYOKKeys | None = None,
) -> bool:
    """Compute and store embedding for an entry if AI consent and embedding key exist."""
    if not entry.allow_ai_processing or not has_embedding_credentials(byok):
        return False
    text = f"{entry.title}\n{entry.mood or ''}\n{_plain_text(entry.content)}".strip()
    if not text:
        return False
    entry.embedding = await get_embedding(text, byok=byok)
    await db.flush()
    return True


async def search_entries_semantic(
    db: AsyncSession,
    user_id: UUID,
    query: str,
    top_k: int = 8,
    byok: BYOKKeys | None = None,
) -> tuple[list[tuple[JournalEntry, float]], int]:
    """Search consenting journal entries using embeddings (if available) + keyword scoring."""
    all_res = await db.execute(
        select(JournalEntry)
        .options(selectinload(JournalEntry.attachments))
        .where(JournalEntry.user_id == user_id)
        .order_by(JournalEntry.entry_date.desc())
    )
    all_entries = all_res.scalars().all()
    consenting = [e for e in all_entries if e.allow_ai_processing]
    excluded_count = len(all_entries) - len(consenting)

    if not consenting:
        return [], excluded_count

    query_vec: list[float] | None = None
    if has_embedding_credentials(byok):
        try:
            query_vec = await get_embedding(query, byok=byok)
        except Exception as exc:
            logger.warning("Query embedding skipped, falling back to keyword search: %s", exc)

    scored: list[tuple[JournalEntry, float]] = []
    for entry in consenting:
        kw = _keyword_score(query, entry)
        vec_sim = 0.0
        if query_vec is not None and entry.embedding:
            vec_sim = max(0.0, _cosine_similarity(query_vec, list(entry.embedding)))
        combined = (0.7 * vec_sim + 0.3 * kw) if (query_vec is not None and entry.embedding) else kw
        if combined > 0.05:
            scored.append((entry, round(float(combined), 4)))

    scored.sort(key=lambda pair: pair[1], reverse=True)
    return scored[:top_k], excluded_count


async def generate_period_reflection(
    db: AsyncSession,
    user_id: UUID,
    period_start: date,
    period_end: date,
    period_type: str,
    profile: JournalingProfile | None,
    byok: BYOKKeys | None = None,
) -> ReflectionReport:
    """Generate a reflection summary across consenting entries in [period_start, period_end]."""
    if not has_llm_credentials(byok):
        raise RuntimeError("No LLM API key configured. Add a key in Settings -> AI Keys (BYOK).")

    res = await db.execute(
        select(JournalEntry)
        .where(
            JournalEntry.user_id == user_id,
            JournalEntry.entry_date >= period_start,
            JournalEntry.entry_date <= period_end,
        )
        .order_by(JournalEntry.entry_date.asc())
    )
    entries = res.scalars().all()
    consenting = [e for e in entries if e.allow_ai_processing]
    excluded_count = len(entries) - len(consenting)

    if not consenting:
        raise ValueError(
            "No entries with AI reflection consent were found in this date range."
        )

    mood_counts = Counter(e.mood for e in consenting if e.mood)
    snippets = []
    for e in consenting[:40]:
        snippets.append(
            f"- Date: {e.entry_date.isoformat()} | Mood: {e.mood or 'unspecified'} | "
            f"Title: {e.title or 'Untitled'}\n  {_plain_text(e.content)[:600]}"
        )
    joined = "\n".join(snippets)
    avoid = ", ".join((profile.topics_to_avoid if profile else [])[:10]) or "none"

    prompt = (
        "You are a thoughtful journaling reflection assistant.\n"
        f"Synthesize the user's {period_type} journal entries from {period_start} to {period_end}.\n"
        f"STRICTLY AVOID dwelling on or bringing up these blocked topics: {avoid}.\n"
        "Rules:\n"
        "- Be warm, grounded, observational, and non-diagnostic (never act like a clinician).\n"
        "- Cite specific patterns, moments of growth, and emotional shifts present in the entries.\n"
        "- Return ONLY a JSON object with this schema:\n"
        '{"title": "Short poetic/clear title", "themes": ["theme1", "theme2", "theme3"], '
        '"summary_markdown": "2-4 short paragraphs + 3 reflective prompts for the next period"}\n\n'
        f"Entries:\n{joined[:12000]}"
    )

    raw = await llm_complete(prompt, max_tokens=900, byok=byok)
    title = f"{period_type.capitalize()} Reflection ({period_start} to {period_end})"
    themes: list[str] = []
    summary_md = raw

    try:
        cleaned = raw.strip()
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            cleaned = match.group(0)
        parsed = json.loads(cleaned)
        title = str(parsed.get("title") or title)[:255]
        themes = [str(t) for t in (parsed.get("themes") or [])][:6]
        summary_md = str(parsed.get("summary_markdown") or raw)
    except Exception:
        pass

    report = ReflectionReport(
        user_id=user_id,
        period_type=period_type,
        period_start=period_start,
        period_end=period_end,
        title=title,
        summary_markdown=summary_md,
        themes=themes,
        mood_summary=dict(mood_counts),
        entry_count=len(consenting),
        excluded_private_count=excluded_count,
    )
    db.add(report)
    await db.flush()
    await db.refresh(report)
    return report


async def chat_with_journal(
    db: AsyncSession,
    session: JournalChatSession,
    user_id: UUID,
    user_message: str,
    byok: BYOKKeys | None = None,
) -> tuple[JournalChatMessage, list[JournalEntry]]:
    """Answer a question grounded strictly in consenting journal entries."""
    if not has_llm_credentials(byok):
        raise RuntimeError("No LLM API key configured. Add a key in Settings -> AI Keys (BYOK).")

    matches, excluded_count = await search_entries_semantic(db, user_id, user_message, top_k=5, byok=byok)

    # If keyword/vector match returned nothing, fall back to the 5 most recent consenting entries
    # so general questions like "How was my week?" still have context.
    if not matches:
        recent_res = await db.execute(
            select(JournalEntry)
            .options(selectinload(JournalEntry.attachments))
            .where(JournalEntry.user_id == user_id, JournalEntry.allow_ai_processing == True)  # noqa: E712
            .order_by(JournalEntry.entry_date.desc())
            .limit(5)
        )
        cited_entries = list(recent_res.scalars().all())
    else:
        cited_entries = [entry for entry, _ in matches]

    user_row = JournalChatMessage(
        session_id=session.id,
        role="user",
        content=user_message,
        cited_entry_ids=[],
    )
    db.add(user_row)
    await db.flush()

    if not cited_entries:
        reply_text = (
            "I don't have any journal entries with AI access enabled yet. "
            "Enable 'Allow optional AI reflection' on entries you'd like to reflect on together."
        )
    else:
        context_lines = []
        for idx, e in enumerate(cited_entries, 1):
            context_lines.append(
                f"[Entry {idx}] ({e.entry_date.isoformat()}, mood: {e.mood or 'none'}) "
                f"{e.title or 'Untitled'}: {_plain_text(e.content)[:1000]}"
            )
        privacy_note = (
            f"Note: {excluded_count} private entries without AI consent were excluded."
            if excluded_count > 0
            else ""
        )
        system_msg = {
            "role": "system",
            "content": (
                "You are JoY, a warm, non-clinical journaling companion. "
                "Answer ONLY using the user's consenting journal entries below. "
                "Cite entries as [Entry 1], [Entry 2] when referencing them. "
                "Never invent details or give medical diagnoses.\n"
                f"{privacy_note}\n\n"
                + "\n\n".join(context_lines)
            ),
        }
        history_res = await db.execute(
            select(JournalChatMessage)
            .where(JournalChatMessage.session_id == session.id)
            .order_by(JournalChatMessage.created_at.asc())
            .limit(12)
        )
        history_msgs = [
            {"role": m.role, "content": m.content}
            for m in history_res.scalars().all()
        ]
        reply_text = await llm_complete_with_history([system_msg, *history_msgs], max_tokens=700, byok=byok)

    assistant_row = JournalChatMessage(
        session_id=session.id,
        role="assistant",
        content=reply_text,
        cited_entry_ids=[str(e.id) for e in cited_entries],
    )
    db.add(assistant_row)
    await db.flush()
    await db.refresh(assistant_row)
    return assistant_row, cited_entries
