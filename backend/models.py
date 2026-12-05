from __future__ import annotations
"""SQLAlchemy models for JoY Journal."""

import uuid
from datetime import date, datetime, timezone
from typing import List, Optional

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    JSON,
    VARCHAR,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    TypeDecorator,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class EmbeddingVector(TypeDecorator):
    """Uses pgvector Vector(1536) on PostgreSQL and JSON on SQLite/other dialects."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(Vector(1536))
        return dialect.type_descriptor(JSON())


# ─── Auth Model ────────────────────────────────────────────────


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username: Mapped[Optional[str]] = mapped_column(VARCHAR(50), unique=True, nullable=True)
    email: Mapped[Optional[str]] = mapped_column(VARCHAR(255), unique=True, nullable=True)
    hashed_password: Mapped[Optional[str]] = mapped_column(VARCHAR(255), nullable=True)
    firebase_uid: Mapped[Optional[str]] = mapped_column(VARCHAR(128), unique=True, nullable=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    last_login: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    profile: Mapped[Optional["JournalingProfile"]] = relationship(
        "JournalingProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    entries: Mapped[List["JournalEntry"]] = relationship(
        "JournalEntry", back_populates="owner", cascade="all, delete-orphan"
    )
    media_attachments: Mapped[List["MediaAttachment"]] = relationship(
        "MediaAttachment", back_populates="owner", cascade="all, delete-orphan"
    )


# ─── Journaling Domain Models ──────────────────────────────────


class JournalingProfile(Base):
    """User onboarding questionnaire & privacy/AI preferences."""

    __tablename__ = "journaling_profiles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    life_goals: Mapped[list] = mapped_column(JSON, default=list)
    interests: Mapped[list] = mapped_column(JSON, default=list)
    preferred_prompt_style: Mapped[str] = mapped_column(String(50), default="reflective")
    default_intensity: Mapped[str] = mapped_column(String(20), default="reflective")
    topics_to_avoid: Mapped[list] = mapped_column(JSON, default=list)
    ai_enabled_by_default: Mapped[bool] = mapped_column(Boolean, default=False)
    onboarded: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user: Mapped["User"] = relationship("User", back_populates="profile")


class PromptTemplate(Base):
    """Curated journaling prompts filtered by mood, intensity, and available time."""

    __tablename__ = "prompt_templates"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    intensity: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # gentle | reflective | deep
    time_bucket_mins: Mapped[int] = mapped_column(Integer, nullable=False, index=True)  # 2 | 5 | 15
    mood_tags: Mapped[list] = mapped_column(JSON, default=list)
    category: Mapped[str] = mapped_column(String(50), default="general")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class JournalEntry(Base):
    """First-class private journal entry model."""

    __tablename__ = "journal_entries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entry_date: Mapped[date] = mapped_column(Date, default=lambda: datetime.now(timezone.utc).date(), index=True)
    title: Mapped[str] = mapped_column(String(300), default="")
    content: Mapped[str] = mapped_column(Text, nullable=False)

    # Mood metadata
    mood: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    mood_intensity: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # 1..5
    mood_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Prompt & session context
    prompt_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("prompt_templates.id", ondelete="SET NULL"), nullable=True
    )
    prompt_text_snapshot: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    question_intensity: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)  # gentle | reflective | deep
    available_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    writing_duration_sec: Mapped[int] = mapped_column(Integer, default=0)

    # Source & OCR readiness (Phase 4)
    source_type: Mapped[str] = mapped_column(String(20), default="typed")  # typed | voice | scan
    ocr_status: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)  # pending | reviewed | failed
    ocr_raw_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ocr_unclear_notes: Mapped[list] = mapped_column(JSON, default=list)

    # Selective AI opt-in (Phase 2 readiness)
    allow_ai_processing: Mapped[bool] = mapped_column(Boolean, default=False)
    followup_questions: Mapped[list] = mapped_column(JSON, default=list)
    embedding: Mapped[Optional[list]] = mapped_column(EmbeddingVector(), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    owner: Mapped["User"] = relationship("User", back_populates="entries")
    prompt: Mapped[Optional["PromptTemplate"]] = relationship("PromptTemplate")
    attachments: Mapped[List["MediaAttachment"]] = relationship(
        "MediaAttachment", back_populates="entry", cascade="all, delete-orphan"
    )


class MediaAttachment(Base):
    """Authenticated image / scan attachment stored in object storage."""

    __tablename__ = "media_attachments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("journal_entries.id", ondelete="CASCADE"), nullable=True, index=True
    )
    storage_key: Mapped[str] = mapped_column(String(500), nullable=False, unique=True)
    original_filename: Mapped[str] = mapped_column(String(255), default="image.webp")
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[str] = mapped_column(String(30), default="entry_image")  # entry_image | scan_original
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    owner: Mapped["User"] = relationship("User", back_populates="media_attachments")
    entry: Mapped[Optional["JournalEntry"]] = relationship("JournalEntry", back_populates="attachments")


# ─── Semantic Cache (Strictly User-Scoped) ──────────────────────


class SemanticCache(Base):
    __tablename__ = "semantic_cache"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cache_key: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    query_text: Mapped[str] = mapped_column(Text, nullable=False)
    query_embedding: Mapped[Optional[list]] = mapped_column(EmbeddingVector(), nullable=True)
    response: Mapped[str] = mapped_column(Text, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    hit_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


# ─── Phase 2: Reflections & Journal Chat Models ────────────────


class ReflectionReport(Base):
    """Saved weekly, monthly, or custom date-range reflection summary."""

    __tablename__ = "reflection_reports"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    period_type: Mapped[str] = mapped_column(String(20), default="monthly")  # weekly | monthly | custom
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    themes: Mapped[list] = mapped_column(JSON, default=list)
    mood_summary: Mapped[dict] = mapped_column(JSON, default=dict)
    entry_count: Mapped[int] = mapped_column(Integer, default=0)
    excluded_private_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class JournalChatSession(Base):
    """Opt-in conversation session grounded in consenting journal entries."""

    __tablename__ = "journal_chat_sessions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), default="Journal Reflection")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    messages: Mapped[List["JournalChatMessage"]] = relationship(
        "JournalChatMessage",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="JournalChatMessage.created_at",
    )


class JournalChatMessage(Base):
    __tablename__ = "journal_chat_messages"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("journal_chat_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    cited_entry_ids: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    session: Mapped["JournalChatSession"] = relationship("JournalChatSession", back_populates="messages")


# ─── Phase 3: Idea Boards Models ───────────────────────────────


class IdeaBoard(Base):
    """User-created brainstorming canvas separate from private journal entries."""

    __tablename__ = "idea_boards"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    cards: Mapped[List["IdeaCard"]] = relationship(
        "IdeaCard", back_populates="board", cascade="all, delete-orphan"
    )
    connections: Mapped[List["IdeaConnection"]] = relationship(
        "IdeaConnection", back_populates="board", cascade="all, delete-orphan"
    )


class IdeaCard(Base):
    __tablename__ = "idea_cards"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    board_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("idea_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    content: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(60), default="general")
    color: Mapped[str] = mapped_column(String(30), default="#FFFFFF")
    pos_x: Mapped[float] = mapped_column(Float, default=120.0)
    pos_y: Mapped[float] = mapped_column(Float, default=120.0)
    linked_entry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("journal_entries.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    board: Mapped["IdeaBoard"] = relationship("IdeaBoard", back_populates="cards")


class IdeaConnection(Base):
    __tablename__ = "idea_connections"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    board_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("idea_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_card_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("idea_cards.id", ondelete="CASCADE"), nullable=False
    )
    target_card_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("idea_cards.id", ondelete="CASCADE"), nullable=False
    )
    label: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    board: Mapped["IdeaBoard"] = relationship("IdeaBoard", back_populates="connections")
