"""Initial schema: decks, cards, review logs and settings.

Revision ID: 0001
Revises:
Create Date: 2026-12-06
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "decks",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("description", sa.String(280)),
        sa.Column("color", sa.String(24), nullable=False),
        sa.Column("cover", sa.String(24), nullable=False),
        sa.Column("topic", sa.String(24)),
        sa.Column("level", sa.String(24)),
        sa.Column("library_key", sa.String(64), unique=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "cards",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "deck_id", sa.Integer(), sa.ForeignKey("decks.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("front", sa.String(500), nullable=False),
        sa.Column("back", sa.String(1000), nullable=False),
        sa.Column("example", sa.String(1000)),
        sa.Column("phonetic", sa.String(120)),
        sa.Column("notes", sa.String(2000)),
        sa.Column("audio_url", sa.String(500)),
        sa.Column("state", sa.Integer(), nullable=False),
        sa.Column("step", sa.Integer()),
        sa.Column("stability", sa.Float()),
        sa.Column("difficulty", sa.Float()),
        sa.Column("due", sa.DateTime(), nullable=False),
        sa.Column("last_review", sa.DateTime()),
        sa.Column("reps", sa.Integer(), nullable=False),
        sa.Column("lapses", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("deleted_at", sa.DateTime()),
    )
    op.create_index("ix_cards_due", "cards", ["due"])
    op.create_index("ix_cards_deck_due", "cards", ["deck_id", "due"])
    op.create_table(
        "review_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "card_id", sa.Integer(), sa.ForeignKey("cards.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(), nullable=False),
        sa.Column("duration_ms", sa.Integer()),
        sa.Column("was_new", sa.Boolean(), nullable=False),
        sa.Column("state_before", sa.Integer(), nullable=False),
        sa.Column("prev_state", sa.Integer(), nullable=False),
        sa.Column("prev_step", sa.Integer()),
        sa.Column("prev_stability", sa.Float()),
        sa.Column("prev_difficulty", sa.Float()),
        sa.Column("prev_due", sa.DateTime(), nullable=False),
        sa.Column("prev_last_review", sa.DateTime()),
        sa.Column("prev_reps", sa.Integer(), nullable=False),
        sa.Column("prev_lapses", sa.Integer(), nullable=False),
    )
    op.create_index("ix_review_logs_card_id", "review_logs", ["card_id"])
    op.create_index("ix_review_logs_reviewed_at", "review_logs", ["reviewed_at"])
    op.create_table(
        "app_settings",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("value", sa.JSON(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("app_settings")
    op.drop_table("review_logs")
    op.drop_table("cards")
    op.drop_table("decks")
