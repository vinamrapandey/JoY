"""Phase 3 idea boards and Phase 4 OCR fields.

Revision ID: 0003_phase3_4_ideas_ocr
Revises: 0002_phase2_reflections
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_phase3_4_ideas_ocr"
down_revision: Union[str, None] = "0002_phase2_reflections"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "journal_entries",
        sa.Column("ocr_unclear_notes", sa.JSON(), nullable=False, server_default="[]"),
    )

    op.create_table(
        "idea_boards",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_idea_boards_user_id", "idea_boards", ["user_id"])

    op.create_table(
        "idea_cards",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("board_id", sa.Uuid(as_uuid=True), sa.ForeignKey("idea_boards.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False, server_default=""),
        sa.Column("category", sa.String(60), nullable=False, server_default="general"),
        sa.Column("color", sa.String(30), nullable=False, server_default="#FFFFFF"),
        sa.Column("pos_x", sa.Float(), nullable=False, server_default="120.0"),
        sa.Column("pos_y", sa.Float(), nullable=False, server_default="120.0"),
        sa.Column(
            "linked_entry_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("journal_entries.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_idea_cards_board_id", "idea_cards", ["board_id"])
    op.create_index("ix_idea_cards_user_id", "idea_cards", ["user_id"])

    op.create_table(
        "idea_connections",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("board_id", sa.Uuid(as_uuid=True), sa.ForeignKey("idea_boards.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_card_id", sa.Uuid(as_uuid=True), sa.ForeignKey("idea_cards.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_card_id", sa.Uuid(as_uuid=True), sa.ForeignKey("idea_cards.id", ondelete="CASCADE"), nullable=False),
        sa.Column("label", sa.String(100), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_idea_connections_board_id", "idea_connections", ["board_id"])
    op.create_index("ix_idea_connections_user_id", "idea_connections", ["user_id"])


def downgrade() -> None:
    op.drop_table("idea_connections")
    op.drop_table("idea_cards")
    op.drop_table("idea_boards")
    with op.batch_alter_table("journal_entries") as batch_op:
        batch_op.drop_column("ocr_unclear_notes")
