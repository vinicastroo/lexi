"""Pydantic API schemas. The class names are part of the contract (the frontend imports them)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from .enums import CardState, CoverKey, DeckColor, Language, Level, Rating, Theme, Topic

# --- reusable constrained strings -------------------------------------------------------------

Front = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
Back = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
DeckName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


def _blank_to_none(value: object) -> object:
    """Optional text fields: surrounding spaces are dropped and "" means "no value"."""
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


class _OptionalText(BaseModel):
    """Mixin: normalises the optional text fields shared by cards."""

    @field_validator(
        "example",
        "phonetic",
        "notes",
        "audio_url",
        "description",
        mode="before",
        check_fields=False,
    )
    @classmethod
    def normalise(cls, value: object) -> object:
        return _blank_to_none(value)


# --- health -----------------------------------------------------------------------------------


class Health(BaseModel):
    status: Literal["ok"] = "ok"
    version: str


# --- decks ------------------------------------------------------------------------------------


class DeckCounts(BaseModel):
    total: int = Field(description="Cards in the deck (soft-deleted ones excluded).")
    new: int = Field(description="New cards that can still be studied today (daily limit applied).")
    learning: int = Field(description="Cards in learning or relearning, due or not.")
    review_due: int = Field(description="Review cards due now.")
    due_now: int = Field(description="Review due now plus learning due within the learn-ahead.")
    mature: int = Field(description="Review cards with a stability of 21 days or more.")
    next_due_at: datetime | None = Field(description="Earliest future due among reviewed cards.")


class DeckCreate(_OptionalText):
    name: DeckName
    description: Annotated[str, StringConstraints(max_length=280)] | None = None
    color: DeckColor
    cover: CoverKey
    topic: Topic | None = None
    level: Level | None = None


class DeckUpdate(_OptionalText):
    """All fields optional. ``null`` clears description, topic and level."""

    name: DeckName | None = None
    description: Annotated[str, StringConstraints(max_length=280)] | None = None
    color: DeckColor | None = None
    cover: CoverKey | None = None
    topic: Topic | None = None
    level: Level | None = None


class DeckRef(BaseModel):
    id: int
    name: str
    color: DeckColor
    cover: CoverKey


class DeckOut(BaseModel):
    id: int
    name: str
    description: str | None
    color: DeckColor
    cover: CoverKey
    topic: Topic | None
    level: Level | None
    library_key: str | None
    created_at: datetime
    updated_at: datetime
    counts: DeckCounts


# --- cards ------------------------------------------------------------------------------------


class CardDraft(_OptionalText):
    front: Front
    back: Back
    example: Annotated[str, StringConstraints(max_length=1000)] | None = None
    phonetic: Annotated[str, StringConstraints(max_length=120)] | None = None
    notes: Annotated[str, StringConstraints(max_length=2000)] | None = None
    audio_url: Annotated[str, StringConstraints(max_length=500)] | None = None


class CardCreate(CardDraft):
    deck_id: int


class CardBulkCreate(BaseModel):
    deck_id: int
    cards: list[CardDraft] = Field(min_length=1, max_length=200)


class CardUpdate(_OptionalText):
    """All fields optional. ``null`` clears example, phonetic, notes and audio_url."""

    deck_id: int | None = None
    front: Front | None = None
    back: Back | None = None
    example: Annotated[str, StringConstraints(max_length=1000)] | None = None
    phonetic: Annotated[str, StringConstraints(max_length=120)] | None = None
    notes: Annotated[str, StringConstraints(max_length=2000)] | None = None
    audio_url: Annotated[str, StringConstraints(max_length=500)] | None = None


class CardOut(BaseModel):
    id: int
    deck_id: int
    front: str
    back: str
    example: str | None
    phonetic: str | None
    notes: str | None
    audio_url: str | None
    state: CardState
    due: datetime
    last_review: datetime | None
    reps: int
    lapses: int
    stability: float | None
    difficulty: float | None
    created_at: datetime
    updated_at: datetime


class CardPage(BaseModel):
    items: list[CardOut]
    total: int
    offset: int
    limit: int


class DuplicateCheck(BaseModel):
    exists: bool
    card_id: int | None


# --- study ------------------------------------------------------------------------------------


class IntervalPreview(BaseModel):
    rating: Rating
    due: datetime
    seconds: int = Field(description="Seconds from now until the card would be due again.")


class StudyCounts(BaseModel):
    new: int
    learning: int
    review: int


class StudyCard(BaseModel):
    card: CardOut
    deck: DeckRef
    intervals: list[IntervalPreview]


class StudyNext(BaseModel):
    card: StudyCard | None
    counts: StudyCounts
    next_due_at: datetime | None = Field(
        description="Earliest future due among reviewed cards, set when nothing is left to study."
    )


class ReviewIn(BaseModel):
    card_id: int
    rating: Rating
    duration_ms: int | None = Field(default=None, ge=0, le=86_400_000)


class ReviewOut(BaseModel):
    review_id: int
    card: CardOut


class UndoOut(BaseModel):
    card: CardOut


# --- stats ------------------------------------------------------------------------------------


class Streak(BaseModel):
    current: int
    best: int
    studied_today: bool
    at_risk: bool


class TodayStats(BaseModel):
    reviews: int
    new_learned: int
    again: int
    time_ms: int
    goal: int
    goal_met: bool


class Retention(BaseModel):
    rate: float | None = Field(description="Null while the sample is under 10 reviews.")
    sample: int


class CardBreakdown(BaseModel):
    total: int
    new: int
    learning: int
    young: int
    mature: int


class StatsOverview(BaseModel):
    streak: Streak
    today: TodayStats
    retention: Retention
    cards: CardBreakdown


class ActivityDay(BaseModel):
    date: date
    reviews: int


class ForecastDay(BaseModel):
    date: date
    due: int


class HardCard(BaseModel):
    id: int
    deck_id: int
    front: str
    back: str
    lapses: int
    again_rate: float


class SessionSummary(BaseModel):
    reviews: int
    again: int
    accuracy: float | None
    new_learned: int
    time_ms: int


# --- library ----------------------------------------------------------------------------------

LibraryLang = Literal["en", "pt-BR"]


class LibrarySample(BaseModel):
    front: str
    back: str


class LibraryDeckOut(BaseModel):
    key: str
    topic: Topic
    level: Level
    name: str
    description: str
    color: DeckColor
    cover: CoverKey
    card_count: int
    installed: bool
    installed_deck_id: int | None
    sample: list[LibrarySample]


# --- settings ---------------------------------------------------------------------------------


class AiSettings(BaseModel):
    model: str
    has_api_key: bool
    api_key_hint: str | None = Field(
        description='Last four characters, like "…a1B2". Never the key.'
    )


class SettingsOut(BaseModel):
    daily_goal: int
    new_cards_per_day: int
    desired_retention: float
    level: Level
    theme: Theme
    language: Language
    tts_voice: str | None
    tts_rate: float
    ai: AiSettings


class SettingsPatch(BaseModel):
    """All fields optional. ``null`` clears ``ai_api_key`` (blank too) and ``tts_voice``."""

    daily_goal: int | None = Field(default=None, ge=1, le=500)
    new_cards_per_day: int | None = Field(default=None, ge=0, le=200)
    desired_retention: float | None = Field(default=None, ge=0.80, le=0.97)
    level: Level | None = None
    theme: Theme | None = None
    language: Language | None = None
    tts_voice: Annotated[str, StringConstraints(max_length=300)] | None = None
    tts_rate: float | None = Field(default=None, ge=0.5, le=1.5)
    ai_api_key: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = (
        None
    )
    ai_model: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
        | None
    ) = None


class AiTestResult(BaseModel):
    ok: bool
    code: str
    message: str


# --- lookup -----------------------------------------------------------------------------------


class Definition(BaseModel):
    definition: str
    example: str | None


class Meaning(BaseModel):
    part_of_speech: str
    definitions: list[Definition]


class LookupResult(BaseModel):
    word: str
    phonetic: str | None
    audio_url: str | None
    meanings: list[Meaning]
    translation: str | None
    source: str


# --- AI ---------------------------------------------------------------------------------------


class GenerateIn(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]
    deck_id: int
    count: int = Field(default=15, ge=5, le=30)
    level: Level


class GeneratedCard(BaseModel):
    front: str
    back: str
    example: str | None
    phonetic: str | None
    notes: str | None
    duplicate: bool = Field(description="True when the deck already has a card with this front.")


class GenerateOut(BaseModel):
    cards: list[GeneratedCard]
    requested: int
    model: str


# --- import / export --------------------------------------------------------------------------


class ImportError(BaseModel):  # the contract names this schema ImportError
    line: int
    message: str
    reason: Literal["invalid", "duplicate"] = "invalid"


class ImportResult(BaseModel):
    imported: int
    skipped: int = Field(description="Rows not imported: duplicates and invalid rows.")
    errors: list[ImportError] = Field(description="One entry per skipped row, at most 50.")


class BackupDeck(BaseModel):
    id: int
    name: str
    description: str | None
    color: DeckColor
    cover: CoverKey
    topic: Topic | None
    level: Level | None
    library_key: str | None
    created_at: datetime
    updated_at: datetime
    cards: list[CardOut]


class BackupReviewLog(BaseModel):
    id: int
    card_id: int
    rating: Rating
    reviewed_at: datetime
    duration_ms: int | None
    was_new: bool
    state_before: int


class BackupSettings(BaseModel):
    daily_goal: int
    new_cards_per_day: int
    desired_retention: float
    level: Level
    theme: Theme
    language: Language
    tts_voice: str | None
    tts_rate: float
    ai_model: str


class Backup(BaseModel):
    model_config = ConfigDict(title="Backup")

    version: int
    exported_at: datetime
    settings: BackupSettings
    decks: list[BackupDeck]
    review_logs: list[BackupReviewLog]
