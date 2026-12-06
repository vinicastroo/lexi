"""SQLAlchemy models (typed, SQLAlchemy 2 style)."""

from __future__ import annotations

from datetime import UTC, datetime
from enum import Enum
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    TypeDecorator,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.engine import Dialect
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from .enums import CardState, CoverKey, DeckColor, Level, Topic

FSRS_LEARNING = 1
FSRS_REVIEW = 2
FSRS_RELEARNING = 3


class UTCDateTime(TypeDecorator[datetime]):
    """Stores UTC as a naive datetime (SQLite has no zones) and returns aware UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Naive datetime: always pass timezone-aware values")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return None if value is None else value.replace(tzinfo=UTC)


def enum_column(enum: type[Enum]) -> SAEnum:
    """A string column holding the enum *values* (no native enum, no CHECK constraint)."""
    return SAEnum(
        enum,
        native_enum=False,
        create_constraint=False,
        length=24,
        values_callable=lambda e: [member.value for member in e],
    )


def utcnow() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class Deck(Base):
    __tablename__ = "decks"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str | None] = mapped_column(String(280))
    color: Mapped[DeckColor] = mapped_column(enum_column(DeckColor))
    cover: Mapped[CoverKey] = mapped_column(enum_column(CoverKey))
    topic: Mapped[Topic | None] = mapped_column(enum_column(Topic))
    level: Mapped[Level | None] = mapped_column(enum_column(Level))
    library_key: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)

    cards: Mapped[list[Card]] = relationship(
        back_populates="deck", cascade="all, delete-orphan", passive_deletes=True
    )


class Card(Base):
    __tablename__ = "cards"
    __table_args__ = (Index("ix_cards_deck_due", "deck_id", "due"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    deck_id: Mapped[int] = mapped_column(ForeignKey("decks.id", ondelete="CASCADE"))
    front: Mapped[str] = mapped_column(String(500))
    back: Mapped[str] = mapped_column(String(1000))
    example: Mapped[str | None] = mapped_column(String(1000))
    phonetic: Mapped[str | None] = mapped_column(String(120))
    notes: Mapped[str | None] = mapped_column(String(2000))
    audio_url: Mapped[str | None] = mapped_column(String(500))

    # FSRS state. ``state`` holds the fsrs.State value: 1 learning, 2 review, 3 relearning.
    # A card is new while ``reps == 0``.
    state: Mapped[int] = mapped_column(Integer, default=FSRS_LEARNING)
    step: Mapped[int | None] = mapped_column(Integer, default=0)
    stability: Mapped[float | None] = mapped_column(Float)
    difficulty: Mapped[float | None] = mapped_column(Float)
    due: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, index=True)
    last_review: Mapped[datetime | None] = mapped_column(UTCDateTime)
    reps: Mapped[int] = mapped_column(Integer, default=0)
    lapses: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, onupdate=utcnow)
    deleted_at: Mapped[datetime | None] = mapped_column(UTCDateTime)

    deck: Mapped[Deck] = relationship(back_populates="cards")

    @property
    def card_state(self) -> CardState:
        if self.reps == 0:
            return CardState.NEW
        if self.state == FSRS_REVIEW:
            return CardState.REVIEW
        if self.state == FSRS_RELEARNING:
            return CardState.RELEARNING
        return CardState.LEARNING


class ReviewLog(Base):
    __tablename__ = "review_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[int] = mapped_column(ForeignKey("cards.id", ondelete="CASCADE"), index=True)
    rating: Mapped[int] = mapped_column(Integer)
    reviewed_at: Mapped[datetime] = mapped_column(UTCDateTime, index=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    was_new: Mapped[bool] = mapped_column(Boolean)
    state_before: Mapped[int] = mapped_column(Integer)

    # Snapshot of the card before the review, so the answer can be undone.
    prev_state: Mapped[int] = mapped_column(Integer)
    prev_step: Mapped[int | None] = mapped_column(Integer)
    prev_stability: Mapped[float | None] = mapped_column(Float)
    prev_difficulty: Mapped[float | None] = mapped_column(Float)
    prev_due: Mapped[datetime] = mapped_column(UTCDateTime)
    prev_last_review: Mapped[datetime | None] = mapped_column(UTCDateTime)
    prev_reps: Mapped[int] = mapped_column(Integer)
    prev_lapses: Mapped[int] = mapped_column(Integer)


class AppSetting(Base):
    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[Any] = mapped_column(JSON)
