"""The built-in deck library: 8 topics x 3 levels, loaded from ``library/<topic>.json``.

The Pydantic models below accept exactly the shape checked by ``scripts/validate_library.py``.
Missing or broken topic files are skipped with a warning so the app still starts.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..enums import TOPIC_DEFAULTS, CoverKey, DeckColor, Level, Topic
from ..errors import AppError, not_found
from ..models import Card, Deck
from ..schemas import LibraryDeckOut, LibraryLang, LibrarySample
from .scheduler import Schedule

logger = logging.getLogger(__name__)

IPA = re.compile(r"^/[a-zæɑɒɔəɚɛɜɝɪʊʌθðŋʃʒʤʧɹɾɫʔˈˌːɡ.‿ ()-]+/$")  # noqa: RUF001
LEVEL_ORDER = (Level.BASIC, Level.INTERMEDIATE, Level.ADVANCED)


class Localized(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")
    en: str = Field(min_length=2, max_length=80)
    pt_br: str = Field(alias="pt-BR", min_length=2, max_length=80)


class LocalizedLong(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")
    en: str = Field(min_length=10, max_length=160)
    pt_br: str = Field(alias="pt-BR", min_length=10, max_length=160)


class LibraryCard(BaseModel):
    model_config = ConfigDict(extra="forbid")
    front: str = Field(min_length=1, max_length=120)
    back: str = Field(min_length=1, max_length=200)
    example: str = Field(min_length=8, max_length=300)
    phonetic: str | None = Field(default=None, max_length=80)
    notes: str | None = Field(default=None, max_length=300)

    @field_validator("front", "back", "example", "notes")
    @classmethod
    def trimmed(cls, value: str | None) -> str | None:
        if value is not None and value != value.strip():
            raise ValueError("leading or trailing spaces")
        return value

    @field_validator("phonetic")
    @classmethod
    def ipa(cls, value: str | None) -> str | None:
        if value is not None and not IPA.match(value):
            raise ValueError(f"not IPA between slashes: {value!r}")
        return value


class LibraryDeckFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    key: str
    level: Level
    name: Localized
    description: LocalizedLong
    cards: list[LibraryCard] = Field(min_length=12, max_length=25)


class LibraryFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: Topic
    decks: list[LibraryDeckFile] = Field(min_length=3, max_length=3)

    @model_validator(mode="after")
    def keys_and_levels(self) -> Self:
        if sorted(deck.level for deck in self.decks) != sorted(LEVEL_ORDER):
            raise ValueError("needs exactly one deck per level")
        for deck in self.decks:
            if deck.key != f"{self.topic.value}-{deck.level.value}":
                raise ValueError(f"key {deck.key!r} must be {self.topic.value}-{deck.level.value}")
        return self


@dataclass(frozen=True)
class LibraryDeck:
    key: str
    topic: Topic
    color: DeckColor
    cover: CoverKey
    source: LibraryDeckFile

    @property
    def level(self) -> Level:
        return self.source.level

    def name(self, lang: LibraryLang) -> str:
        return self.source.name.pt_br if lang == "pt-BR" else self.source.name.en

    def description(self, lang: LibraryLang) -> str:
        return self.source.description.pt_br if lang == "pt-BR" else self.source.description.en


class Library:
    """The catalogue, read lazily once and kept in memory."""

    def __init__(self, directory: Path) -> None:
        self.directory = directory
        self._decks: dict[str, LibraryDeck] | None = None

    def _load(self) -> dict[str, LibraryDeck]:
        decks: dict[str, LibraryDeck] = {}
        for topic in Topic:
            path = self.directory / f"{topic.value}.json"
            if not path.is_file():
                logger.warning("Library file missing: %s", path.name)
                continue
            try:
                data = LibraryFile.model_validate(json.loads(path.read_text(encoding="utf-8")))
            except (ValidationError, json.JSONDecodeError, OSError) as exc:
                logger.warning("Library file skipped (%s): %s", path.name, exc)
                continue
            if data.topic is not topic:
                logger.warning("Library file skipped (%s): topic mismatch", path.name)
                continue
            color, cover = TOPIC_DEFAULTS[topic]
            for deck in sorted(data.decks, key=lambda d: LEVEL_ORDER.index(d.level)):
                decks[deck.key] = LibraryDeck(deck.key, topic, color, cover, deck)
        return decks

    @property
    def decks(self) -> dict[str, LibraryDeck]:
        if self._decks is None:
            self._decks = self._load()
        return self._decks

    def get(self, key: str) -> LibraryDeck:
        deck = self.decks.get(key)
        if deck is None:
            raise not_found("not_found", "Library deck", key)
        return deck


def list_library(session: Session, library: Library, lang: LibraryLang) -> list[LibraryDeckOut]:
    installed = {
        key: deck_id
        for key, deck_id in session.execute(
            select(Deck.library_key, Deck.id).where(Deck.library_key.is_not(None))
        )
    }
    return [
        LibraryDeckOut(
            key=deck.key,
            topic=deck.topic,
            level=deck.level,
            name=deck.name(lang),
            description=deck.description(lang),
            color=deck.color,
            cover=deck.cover,
            card_count=len(deck.source.cards),
            installed=deck.key in installed,
            installed_deck_id=installed.get(deck.key),
            sample=[LibrarySample(front=c.front, back=c.back) for c in deck.source.cards[:3]],
        )
        for deck in library.decks.values()
    ]


def install(session: Session, library: Library, key: str, lang: LibraryLang, now: datetime) -> Deck:
    entry = library.get(key)
    existing = session.scalar(select(Deck.id).where(Deck.library_key == key))
    if existing is not None:
        raise AppError(
            409, "already_installed", "This deck is already in your library.", deck_id=existing
        )
    return install_entry(session, entry, lang, now)


def install_entry(session: Session, entry: LibraryDeck, lang: LibraryLang, now: datetime) -> Deck:
    deck = Deck(
        name=entry.name(lang),
        description=entry.description(lang),
        color=entry.color,
        cover=entry.cover,
        topic=entry.topic,
        level=entry.level,
        library_key=entry.key,
        created_at=now,
        updated_at=now,
    )
    session.add(deck)
    session.flush()
    for source in entry.source.cards:
        card = Card(
            deck_id=deck.id,
            front=source.front,
            back=source.back,
            example=source.example,
            phonetic=source.phonetic,
            notes=source.notes,
            created_at=now,
            updated_at=now,
        )
        Schedule.fresh(now).apply_to(card)
        session.add(card)
    session.commit()
    return deck
