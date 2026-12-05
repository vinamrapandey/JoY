from __future__ import annotations
"""Curated prompt engine with optional privacy-respecting AI personalization."""

import logging
import random
from typing import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from middleware.byok import BYOKKeys
from models import JournalingProfile, PromptTemplate
from schemas import PromptOut
from services.llm import has_llm_credentials, llm_complete

logger = logging.getLogger(__name__)

CURATED_PROMPTS: list[dict] = [
    # Gentle (2 / 5 / 15 mins)
    {
        "slug": "gentle-2-breath",
        "text": "What is one small thing that brought you a moment of ease today?",
        "intensity": "gentle",
        "time_bucket_mins": 2,
        "mood_tags": ["calm", "tired", "anxious", "overwhelmed"],
        "category": "gratitude",
    },
    {
        "slug": "gentle-2-body-check",
        "text": "Describe how your energy feels right now in three honest words, without trying to fix it.",
        "intensity": "gentle",
        "time_bucket_mins": 2,
        "mood_tags": ["tired", "anxious", "calm", "sad"],
        "category": "grounding",
    },
    {
        "slug": "gentle-5-small-win",
        "text": "What is one thing you handled gently or got through today that deserves quiet credit?",
        "intensity": "gentle",
        "time_bucket_mins": 5,
        "mood_tags": ["tired", "hopeful", "grateful", "overwhelmed"],
        "category": "self-compassion",
    },
    {
        "slug": "gentle-5-sensory",
        "text": "Write about a place, sound, or routine that makes you feel safe and unhurried.",
        "intensity": "gentle",
        "time_bucket_mins": 5,
        "mood_tags": ["calm", "anxious", "sad"],
        "category": "grounding",
    },
    {
        "slug": "gentle-15-letter-of-kindness",
        "text": "If a close friend had the exact day you just had, what would you gently tell them tonight?",
        "intensity": "gentle",
        "time_bucket_mins": 15,
        "mood_tags": ["sad", "tired", "overwhelmed", "anxious"],
        "category": "self-compassion",
    },
    {
        "slug": "gentle-15-gratitude-map",
        "text": "Take your time describing three ordinary details from this week that you would miss if they disappeared.",
        "intensity": "gentle",
        "time_bucket_mins": 15,
        "mood_tags": ["grateful", "calm", "hopeful"],
        "category": "gratitude",
    },
    # Reflective (2 / 5 / 15 mins)
    {
        "slug": "reflective-2-headline",
        "text": "If today were a short chapter, what title would you give it and why?",
        "intensity": "reflective",
        "time_bucket_mins": 2,
        "mood_tags": ["calm", "energized", "hopeful", "tired"],
        "category": "daily-review",
    },
    {
        "slug": "reflective-2-attention",
        "text": "What took up the most space in your mind today—and did it deserve that space?",
        "intensity": "reflective",
        "time_bucket_mins": 2,
        "mood_tags": ["anxious", "overwhelmed", "energized"],
        "category": "clarity",
    },
    {
        "slug": "reflective-5-turning-point",
        "text": "Was there a moment today where your mood shifted? What happened right before it?",
        "intensity": "reflective",
        "time_bucket_mins": 5,
        "mood_tags": ["anxious", "sad", "calm", "energized"],
        "category": "emotions",
    },
    {
        "slug": "reflective-5-boundaries",
        "text": "Where did you say yes when you wanted to say no—or honor a boundary you are proud of?",
        "intensity": "reflective",
        "time_bucket_mins": 5,
        "mood_tags": ["tired", "overwhelmed", "calm", "hopeful"],
        "category": "boundaries",
    },
    {
        "slug": "reflective-15-expectations",
        "text": "Compare how you hoped this week would feel with how it actually unfolded. What surprised you?",
        "intensity": "reflective",
        "time_bucket_mins": 15,
        "mood_tags": ["hopeful", "tired", "grateful", "sad"],
        "category": "growth",
    },
    {
        "slug": "reflective-15-relationships",
        "text": "Think about a recent conversation that stayed with you. What went unspoken on your side?",
        "intensity": "reflective",
        "time_bucket_mins": 15,
        "mood_tags": ["anxious", "sad", "grateful", "calm"],
        "category": "relationships",
    },
    # Deep (2 / 5 / 15 mins)
    {
        "slug": "deep-2-truth",
        "text": "What honest feeling have you been postponing acknowledging this week?",
        "intensity": "deep",
        "time_bucket_mins": 2,
        "mood_tags": ["sad", "anxious", "overwhelmed", "calm"],
        "category": "honesty",
    },
    {
        "slug": "deep-2-alignment",
        "text": "Did your actions today move you closer to the person you want to become?",
        "intensity": "deep",
        "time_bucket_mins": 2,
        "mood_tags": ["energized", "hopeful", "tired"],
        "category": "values",
    },
    {
        "slug": "deep-5-pattern",
        "text": "What recurring worry or reaction showed up again today, and what is it trying to protect you from?",
        "intensity": "deep",
        "time_bucket_mins": 5,
        "mood_tags": ["anxious", "overwhelmed", "sad"],
        "category": "patterns",
    },
    {
        "slug": "deep-5-fear-vs-desire",
        "text": "What are you avoiding right now—and what might become possible if you took one imperfect step toward it?",
        "intensity": "deep",
        "time_bucket_mins": 5,
        "mood_tags": ["hopeful", "anxious", "energized"],
        "category": "growth",
    },
    {
        "slug": "deep-15-values-audit",
        "text": "Look at how you spent your time and emotional energy this month. What matters deeply to you that is getting leftovers?",
        "intensity": "deep",
        "time_bucket_mins": 15,
        "mood_tags": ["tired", "overwhelmed", "hopeful", "calm"],
        "category": "values",
    },
    {
        "slug": "deep-15-letting-go",
        "text": "What belief, expectation, or version of yourself are you ready to outgrow—and what feels scary about letting it go?",
        "intensity": "deep",
        "time_bucket_mins": 15,
        "mood_tags": ["sad", "hopeful", "calm", "grateful"],
        "category": "identity",
    },
]


def _closest_time_bucket(minutes: int) -> int:
    if minutes <= 3:
        return 2
    if minutes <= 10:
        return 5
    return 15


def _violates_avoid_list(text: str, category: str, avoid_topics: Sequence[str]) -> bool:
    haystack = f"{text} {category}".lower()
    for topic in avoid_topics:
        cleaned = str(topic).strip().lower()
        if cleaned and cleaned in haystack:
            return True
    return False


async def ensure_prompts_seeded(db: AsyncSession) -> None:
    """Idempotently seed curated prompt templates."""
    existing = await db.execute(select(PromptTemplate.slug))
    existing_slugs = set(existing.scalars().all())
    added = False
    for item in CURATED_PROMPTS:
        if item["slug"] not in existing_slugs:
            db.add(PromptTemplate(**item))
            added = True
    if added:
        await db.commit()


async def recommend_prompt(
    db: AsyncSession,
    profile: JournalingProfile | None,
    mood: str | None,
    intensity: str,
    available_minutes: int,
    exclude_prompt_ids: list[UUID] | None = None,
    use_ai: bool = False,
    byok: BYOKKeys | None = None,
) -> PromptOut:
    """Select a curated prompt matching intensity, time, and mood—respecting topics_to_avoid.

    Only generates an AI-tailored prompt when `use_ai=True`, user consented in profile,
    and LLM credentials are configured.
    """
    await ensure_prompts_seeded(db)

    avoid_topics = (profile.topics_to_avoid if profile else []) or []
    bucket = _closest_time_bucket(available_minutes)
    excluded = set(exclude_prompt_ids or [])

    if use_ai and profile and profile.ai_enabled_by_default and has_llm_credentials(byok):
        try:
            goals = ", ".join(profile.life_goals[:5]) or "personal clarity"
            interests = ", ".join(profile.interests[:5]) or "everyday life"
            avoid_str = ", ".join(avoid_topics[:10]) or "none"
            prompt_req = (
                "You are a warm, non-judgmental journaling companion.\n"
                f"Generate ONE {intensity} journaling prompt suitable for a {bucket}-minute writing session.\n"
                f"Current mood: {mood or 'unspecified'}.\n"
                f"User's style preference: {profile.preferred_prompt_style}.\n"
                f"Goals/interests context: {goals}; {interests}.\n"
                f"STRICTLY AVOID these topics: {avoid_str}.\n"
                "Rules: 1-2 sentences, open-ended, gentle and supportive, no therapy/clinical jargon. "
                "Return ONLY the prompt text."
            )
            ai_text = await llm_complete(prompt_req, lang="en", max_tokens=140, byok=byok)
            if ai_text and not _violates_avoid_list(ai_text, "", avoid_topics):
                return PromptOut(
                    id=None,
                    text=ai_text.strip().strip('"'),
                    intensity=intensity,
                    time_bucket_mins=bucket,
                    category="personalized",
                    source="ai",
                )
        except Exception as exc:
            logger.warning("AI prompt personalization fell back to curated library: %s", exc)

    res = await db.execute(select(PromptTemplate).where(PromptTemplate.is_active == True))  # noqa: E712
    all_prompts = res.scalars().all()

    def _eligible(p: PromptTemplate) -> bool:
        return p.id not in excluded and not _violates_avoid_list(p.text, p.category, avoid_topics)

    candidates = [p for p in all_prompts if _eligible(p)]
    if not candidates:
        # Reset exclusion if the user cycled through every prompt
        candidates = [p for p in all_prompts if not _violates_avoid_list(p.text, p.category, avoid_topics)] or all_prompts

    # Tiered scoring: exact intensity + time + mood > exact intensity + time > exact intensity > any
    def _score(p: PromptTemplate) -> tuple[int, int, int]:
        intensity_match = 1 if p.intensity == intensity else 0
        time_match = 1 if p.time_bucket_mins == bucket else 0
        mood_match = 1 if (mood and mood.lower() in [m.lower() for m in (p.mood_tags or [])]) else 0
        return (intensity_match, time_match, mood_match)

    candidates.sort(key=_score, reverse=True)
    top_score = _score(candidates[0])
    top_tier = [p for p in candidates if _score(p) == top_score]
    chosen = random.choice(top_tier)

    return PromptOut(
        id=chosen.id,
        text=chosen.text,
        intensity=chosen.intensity,
        time_bucket_mins=chosen.time_bucket_mins,
        category=chosen.category,
        source="curated",
    )
