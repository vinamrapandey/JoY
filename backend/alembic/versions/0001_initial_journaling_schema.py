"""Initial journaling schema.

Revision ID: 0001_initial_journaling
Revises:
Create Date: 2026-12-05
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from models import EmbeddingVector

revision: str = "0001_initial_journaling"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("username", sa.VARCHAR(50), unique=True, nullable=True),
        sa.Column("email", sa.VARCHAR(255), unique=True, nullable=True),
        sa.Column("hashed_password", sa.VARCHAR(255), nullable=True),
        sa.Column("firebase_uid", sa.VARCHAR(128), unique=True, nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_login", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_users_firebase_uid", "users", ["firebase_uid"], unique=True)

    op.create_table(
        "journaling_profiles",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("life_goals", sa.JSON(), nullable=False),
        sa.Column("interests", sa.JSON(), nullable=False),
        sa.Column("preferred_prompt_style", sa.String(50), nullable=False),
        sa.Column("default_intensity", sa.String(20), nullable=False),
        sa.Column("topics_to_avoid", sa.JSON(), nullable=False),
        sa.Column("ai_enabled_by_default", sa.Boolean(), nullable=False),
        sa.Column("onboarded", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_journaling_profiles_user_id", "journaling_profiles", ["user_id"], unique=True)

    op.create_table(
        "prompt_templates",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(100), nullable=False, unique=True),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("intensity", sa.String(20), nullable=False),
        sa.Column("time_bucket_mins", sa.Integer(), nullable=False),
        sa.Column("mood_tags", sa.JSON(), nullable=False),
        sa.Column("category", sa.String(50), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_prompt_templates_intensity", "prompt_templates", ["intensity"])
    op.create_index("ix_prompt_templates_time_bucket_mins", "prompt_templates", ["time_bucket_mins"])

    op.create_table(
        "journal_entries",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entry_date", sa.Date(), nullable=False),
        sa.Column("title", sa.String(300), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("mood", sa.String(50), nullable=True),
        sa.Column("mood_intensity", sa.Integer(), nullable=True),
        sa.Column("mood_note", sa.Text(), nullable=True),
        sa.Column("prompt_id", sa.Uuid(as_uuid=True), sa.ForeignKey("prompt_templates.id", ondelete="SET NULL"), nullable=True),
        sa.Column("prompt_text_snapshot", sa.Text(), nullable=True),
        sa.Column("question_intensity", sa.String(20), nullable=True),
        sa.Column("available_minutes", sa.Integer(), nullable=True),
        sa.Column("writing_duration_sec", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("source_type", sa.String(20), nullable=False, server_default="typed"),
        sa.Column("ocr_status", sa.String(20), nullable=True),
        sa.Column("ocr_raw_text", sa.Text(), nullable=True),
        sa.Column("allow_ai_processing", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("followup_questions", sa.JSON(), nullable=False),
        sa.Column("embedding", EmbeddingVector(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_journal_entries_user_id", "journal_entries", ["user_id"])
    op.create_index("ix_journal_entries_entry_date", "journal_entries", ["entry_date"])
    op.create_index("ix_journal_entries_mood", "journal_entries", ["mood"])

    op.create_table(
        "media_attachments",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entry_id", sa.Uuid(as_uuid=True), sa.ForeignKey("journal_entries.id", ondelete="CASCADE"), nullable=True),
        sa.Column("storage_key", sa.String(500), nullable=False, unique=True),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("mime_type", sa.String(100), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("role", sa.String(30), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_media_attachments_user_id", "media_attachments", ["user_id"])
    op.create_index("ix_media_attachments_entry_id", "media_attachments", ["entry_id"])

    op.create_table(
        "semantic_cache",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("cache_key", sa.String(100), nullable=False),
        sa.Column("query_text", sa.Text(), nullable=False),
        sa.Column("query_embedding", EmbeddingVector(), nullable=True),
        sa.Column("response", sa.Text(), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("hit_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_semantic_cache_user_id", "semantic_cache", ["user_id"])
    op.create_index("ix_semantic_cache_cache_key", "semantic_cache", ["cache_key"])


def downgrade() -> None:
    op.drop_table("semantic_cache")
    op.drop_table("media_attachments")
    op.drop_table("journal_entries")
    op.drop_table("prompt_templates")
    op.drop_table("journaling_profiles")
    op.drop_table("users")
