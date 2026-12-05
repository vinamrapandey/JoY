from __future__ import annotations
"""Pydantic schemas for JoY Journal API."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


QuestionIntensity = Literal["gentle", "reflective", "deep"]
SourceType = Literal["typed", "voice", "scan"]


# ─── Profile & Onboarding Schemas ───────────────────────────────


class JournalingProfileIn(BaseModel):
    life_goals: list[str] = Field(default_factory=list, max_length=20)
    interests: list[str] = Field(default_factory=list, max_length=20)
    preferred_prompt_style: str = Field(default="reflective", max_length=50)
    default_intensity: QuestionIntensity = "reflective"
    topics_to_avoid: list[str] = Field(default_factory=list, max_length=30)
    ai_enabled_by_default: bool = False
    onboarded: bool = True


class JournalingProfileOut(BaseModel):
    id: UUID
    user_id: UUID
    life_goals: list[str] = []
    interests: list[str] = []
    preferred_prompt_style: str
    default_intensity: str
    topics_to_avoid: list[str] = []
    ai_enabled_by_default: bool
    onboarded: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ─── Phase 2: Reflections, Search & Chat Schemas ────────────────


class FollowupQuestionsOut(BaseModel):
    entry_id: UUID
    followup_questions: list[str]


class MoodTimelinePoint(BaseModel):
    entry_date: date
    mood: str | None = None
    mood_intensity: int | None = None


class MoodStatsOut(BaseModel):
    days: int
    total_entries: int
    total_writing_minutes: int
    avg_mood_intensity: float | None = None
    mood_counts: dict[str, int] = {}
    timeline: list[MoodTimelinePoint] = []


class ReflectionGenerateRequest(BaseModel):
    period_type: Literal["weekly", "monthly", "custom"] = "monthly"
    period_start: date
    period_end: date


class ReflectionReportOut(BaseModel):
    id: UUID
    period_type: str
    period_start: date
    period_end: date
    title: str
    summary_markdown: str
    themes: list[str] = []
    mood_summary: dict[str, int] = {}
    entry_count: int
    excluded_private_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class SemanticSearchResultOut(BaseModel):
    entry: JournalEntryOut
    score: float


class SemanticSearchResponse(BaseModel):
    query: str
    results: list[SemanticSearchResultOut]
    excluded_private_count: int = 0


class JournalChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: UUID | None = None


class JournalChatMessageOut(BaseModel):
    id: UUID
    role: str
    content: str
    cited_entry_ids: list[str] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class JournalChatSessionOut(BaseModel):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class JournalChatTurnOut(BaseModel):
    session: JournalChatSessionOut
    reply: JournalChatMessageOut
    cited_entries: list[JournalEntryOut] = []


# ─── Phase 3: Idea Board Schemas ────────────────────────────────


class IdeaBoardCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)


class IdeaBoardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)


class IdeaCardCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(default="", max_length=4000)
    category: str = Field(default="general", max_length=60)
    color: str = Field(default="#FFFFFF", max_length=30)
    pos_x: float = 120.0
    pos_y: float = 120.0
    linked_entry_id: UUID | None = None


class IdeaCardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, max_length=4000)
    category: str | None = Field(default=None, max_length=60)
    color: str | None = Field(default=None, max_length=30)
    pos_x: float | None = None
    pos_y: float | None = None
    linked_entry_id: UUID | None = None


class IdeaCardOut(BaseModel):
    id: UUID
    board_id: UUID
    title: str
    content: str
    category: str
    color: str
    pos_x: float
    pos_y: float
    linked_entry_id: UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class IdeaConnectionCreate(BaseModel):
    source_card_id: UUID
    target_card_id: UUID
    label: str | None = Field(default=None, max_length=100)


class IdeaConnectionOut(BaseModel):
    id: UUID
    board_id: UUID
    source_card_id: UUID
    target_card_id: UUID
    label: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class IdeaBoardOut(BaseModel):
    id: UUID
    title: str
    description: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class IdeaBoardDetailOut(IdeaBoardOut):
    cards: list[IdeaCardOut] = []
    connections: list[IdeaConnectionOut] = []


class BrainstormRequest(BaseModel):
    focus: str = Field(default="", max_length=500)


class BrainstormSparkOut(BaseModel):
    title: str
    content: str
    category: str = "spark"


class BrainstormResponse(BaseModel):
    sparks: list[BrainstormSparkOut]


# ─── Phase 4: Physical-to-Digital OCR Schemas ──────────────────


class ScanConfirmRequest(BaseModel):
    entry_date: date | None = None
    title: str = Field(default="", max_length=300)
    content: str = Field(..., min_length=1)
    mood: str | None = Field(default=None, max_length=50)
    mood_intensity: int | None = Field(default=None, ge=1, le=5)
    allow_ai_processing: bool = False


# ─── Prompt Schemas ─────────────────────────────────────────────


class PromptRecommendRequest(BaseModel):
    mood: str | None = Field(default=None, max_length=50)
    intensity: QuestionIntensity = "reflective"
    available_minutes: int = Field(default=5, ge=1, le=120)
    exclude_prompt_ids: list[UUID] = Field(default_factory=list)
    use_ai: bool = False


class PromptOut(BaseModel):
    id: UUID | None = None
    text: str
    intensity: str
    time_bucket_mins: int
    category: str = "general"
    source: Literal["curated", "ai"] = "curated"


# ─── Media Schemas ──────────────────────────────────────────────


class MediaAttachmentOut(BaseModel):
    id: UUID
    entry_id: UUID | None = None
    original_filename: str
    mime_type: str
    size_bytes: int
    role: str
    url: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── Journal Entry Schemas ──────────────────────────────────────


class JournalEntryCreate(BaseModel):
    entry_date: date | None = None
    title: str = Field(default="", max_length=300)
    content: str = Field(..., min_length=1)
    mood: str | None = Field(default=None, max_length=50)
    mood_intensity: int | None = Field(default=None, ge=1, le=5)
    mood_note: str | None = Field(default=None, max_length=1000)
    prompt_id: UUID | None = None
    prompt_text_snapshot: str | None = None
    question_intensity: QuestionIntensity | None = None
    available_minutes: int | None = Field(default=None, ge=1, le=180)
    writing_duration_sec: int = Field(default=0, ge=0, le=86400)
    source_type: SourceType = "typed"
    allow_ai_processing: bool = False
    media_ids: list[UUID] = Field(default_factory=list)


class JournalEntryUpdate(BaseModel):
    entry_date: date | None = None
    title: str | None = Field(default=None, max_length=300)
    content: str | None = Field(default=None, min_length=1)
    mood: str | None = Field(default=None, max_length=50)
    mood_intensity: int | None = Field(default=None, ge=1, le=5)
    mood_note: str | None = Field(default=None, max_length=1000)
    allow_ai_processing: bool | None = None
    media_ids: list[UUID] | None = None


class JournalEntryOut(BaseModel):
    id: UUID
    entry_date: date
    title: str
    content: str
    mood: str | None = None
    mood_intensity: int | None = None
    mood_note: str | None = None
    prompt_id: UUID | None = None
    prompt_text_snapshot: str | None = None
    question_intensity: str | None = None
    available_minutes: int | None = None
    writing_duration_sec: int = 0
    source_type: str = "typed"
    ocr_status: str | None = None
    ocr_raw_text: str | None = None
    ocr_unclear_notes: list[str] = []
    allow_ai_processing: bool = False
    followup_questions: list[str] = []
    attachments: list[MediaAttachmentOut] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ─── Phase 2: Reflections, Search & Chat Schemas ────────────────


class FollowupQuestionsOut(BaseModel):
    entry_id: UUID
    followup_questions: list[str]


class MoodTimelinePoint(BaseModel):
    entry_date: date
    mood: str | None = None
    mood_intensity: int | None = None


class MoodStatsOut(BaseModel):
    days: int
    total_entries: int
    total_writing_minutes: int
    avg_mood_intensity: float | None = None
    mood_counts: dict[str, int] = {}
    timeline: list[MoodTimelinePoint] = []


class ReflectionGenerateRequest(BaseModel):
    period_type: Literal["weekly", "monthly", "custom"] = "monthly"
    period_start: date
    period_end: date


class ReflectionReportOut(BaseModel):
    id: UUID
    period_type: str
    period_start: date
    period_end: date
    title: str
    summary_markdown: str
    themes: list[str] = []
    mood_summary: dict[str, int] = {}
    entry_count: int
    excluded_private_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class SemanticSearchResultOut(BaseModel):
    entry: JournalEntryOut
    score: float


class SemanticSearchResponse(BaseModel):
    query: str
    results: list[SemanticSearchResultOut]
    excluded_private_count: int = 0


class JournalChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: UUID | None = None


class JournalChatMessageOut(BaseModel):
    id: UUID
    role: str
    content: str
    cited_entry_ids: list[str] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class JournalChatSessionOut(BaseModel):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class JournalChatTurnOut(BaseModel):
    session: JournalChatSessionOut
    reply: JournalChatMessageOut
    cited_entries: list[JournalEntryOut] = []


# ─── Phase 3: Idea Board Schemas ────────────────────────────────


class IdeaBoardCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)


class IdeaBoardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)


class IdeaCardCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(default="", max_length=4000)
    category: str = Field(default="general", max_length=60)
    color: str = Field(default="#FFFFFF", max_length=30)
    pos_x: float = 120.0
    pos_y: float = 120.0
    linked_entry_id: UUID | None = None


class IdeaCardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, max_length=4000)
    category: str | None = Field(default=None, max_length=60)
    color: str | None = Field(default=None, max_length=30)
    pos_x: float | None = None
    pos_y: float | None = None
    linked_entry_id: UUID | None = None


class IdeaCardOut(BaseModel):
    id: UUID
    board_id: UUID
    title: str
    content: str
    category: str
    color: str
    pos_x: float
    pos_y: float
    linked_entry_id: UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class IdeaConnectionCreate(BaseModel):
    source_card_id: UUID
    target_card_id: UUID
    label: str | None = Field(default=None, max_length=100)


class IdeaConnectionOut(BaseModel):
    id: UUID
    board_id: UUID
    source_card_id: UUID
    target_card_id: UUID
    label: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class IdeaBoardOut(BaseModel):
    id: UUID
    title: str
    description: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class IdeaBoardDetailOut(IdeaBoardOut):
    cards: list[IdeaCardOut] = []
    connections: list[IdeaConnectionOut] = []


class BrainstormRequest(BaseModel):
    focus: str = Field(default="", max_length=500)


class BrainstormSparkOut(BaseModel):
    title: str
    content: str
    category: str = "spark"


class BrainstormResponse(BaseModel):
    sparks: list[BrainstormSparkOut]


# ─── Phase 4: Physical-to-Digital OCR Schemas ──────────────────


class ScanConfirmRequest(BaseModel):
    entry_date: date | None = None
    title: str = Field(default="", max_length=300)
    content: str = Field(..., min_length=1)
    mood: str | None = Field(default=None, max_length=50)
    mood_intensity: int | None = Field(default=None, ge=1, le=5)
    allow_ai_processing: bool = False
