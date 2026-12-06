"""Validate the built-in deck library (src/lexi_api/library/*.json).

Usage: uv run python scripts/validate_library.py [topic ...]
Exit code 1 when any file breaks the schema or a hard rule; warnings never fail.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

LIBRARY = Path(__file__).resolve().parent.parent / "src" / "lexi_api" / "library"
TOPICS = ("work", "tech", "science", "relationships", "travel", "food", "health", "everyday")
LEVELS = ("basic", "intermediate", "advanced")
IPA = re.compile(r"^/[a-zæɑɒɔəɚɛɜɝɪʊʌθðŋʃʒʤʧɹɾɫʔˈˌːɡ.‿ ()-]+/$")  # noqa: RUF001
STOP = {
    "to",
    "a",
    "an",
    "the",
    "be",
    "get",
    "of",
    "in",
    "on",
    "at",
    "for",
    "with",
    "up",
    "out",
    "off",
}


class Localized(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")
    en: str = Field(min_length=2, max_length=80)
    pt_br: str = Field(alias="pt-BR", min_length=2, max_length=80)


class LocalizedLong(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")
    en: str = Field(min_length=10, max_length=160)
    pt_br: str = Field(alias="pt-BR", min_length=10, max_length=160)


class Card(BaseModel):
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


class Deck(BaseModel):
    model_config = ConfigDict(extra="forbid")
    key: str
    level: Literal["basic", "intermediate", "advanced"]
    name: Localized
    description: LocalizedLong
    cards: list[Card] = Field(min_length=12, max_length=25)


class LibraryFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: Literal[
        "work", "tech", "science", "relationships", "travel", "food", "health", "everyday"
    ]
    decks: list[Deck] = Field(min_length=3, max_length=3)


def head_word(front: str) -> str:
    words = [w for w in re.findall(r"[a-zA-Z']+", front.lower()) if w not in STOP]
    return words[0] if words else front.lower()


def check(path: Path) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    try:
        data = LibraryFile.model_validate(json.loads(path.read_text(encoding="utf-8")))
    except (ValidationError, json.JSONDecodeError) as exc:
        return [f"{path.name}: {exc}"], []
    if path.stem != data.topic:
        errors.append(f"{path.name}: topic {data.topic!r} must match the file name")
    levels = [deck.level for deck in data.decks]
    if sorted(levels, key=LEVELS.index) != list(LEVELS):
        errors.append(f"{path.name}: needs exactly one deck per level {LEVELS}, got {levels}")
    seen_topic: dict[str, str] = {}
    for deck in data.decks:
        if deck.key != f"{data.topic}-{deck.level}":
            errors.append(f"{path.name}: key {deck.key!r} must be {data.topic}-{deck.level}")
        for card in deck.cards:
            norm = card.front.lower()
            if norm in seen_topic:
                errors.append(
                    f"{deck.key}: duplicate front {card.front!r} (also in {seen_topic[norm]})"
                )
            seen_topic[norm] = deck.key
            if card.back.strip().lower() == norm:
                errors.append(f"{deck.key}: back equals front for {card.front!r}")
            stem = head_word(card.front)[:4]
            if stem and stem not in card.example.lower():
                warnings.append(f"{deck.key}: example may not use {card.front!r}: {card.example!r}")
            if len(card.front.split()) <= 3 and card.phonetic is None:
                warnings.append(f"{deck.key}: short front {card.front!r} has no phonetic")
    return errors, warnings


def main(argv: list[str]) -> int:
    topics = argv or [p.stem for p in sorted(LIBRARY.glob("*.json"))]
    total_errors = 0
    for topic in topics:
        path = LIBRARY / f"{topic}.json"
        if not path.exists():
            print(f"MISSING {path.name}")
            total_errors += 1
            continue
        errors, warnings = check(path)
        cards = sum(
            len(d["cards"]) for d in json.loads(path.read_text(encoding="utf-8")).get("decks", [])
        )
        print(f"{path.name}: {cards} cards, {len(errors)} error(s), {len(warnings)} warning(s)")
        for line in errors:
            print(f"  ERROR {line}")
        for line in warnings:
            print(f"  warn  {line}")
        total_errors += len(errors)
    missing = set(TOPICS) - {p.stem for p in LIBRARY.glob("*.json")}
    if not argv and missing:
        print(f"Topics without a file yet: {sorted(missing)}")
    return 1 if total_errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
