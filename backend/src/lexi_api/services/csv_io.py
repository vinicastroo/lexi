"""CSV import and export for a deck."""

from __future__ import annotations

import csv
import io
import re
from collections.abc import Iterator
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..errors import AppError
from ..models import Card
from ..schemas import CardDraft, ImportError, ImportResult
from . import cards as cards_service

MAX_UPLOAD_BYTES = 2 * 1024 * 1024
MAX_REPORTED_ERRORS = 50
COLUMNS = ("front", "back", "example", "phonetic", "notes")
DELIMITERS = (",", ";", "\t")
LIMITS = {"front": 500, "back": 1000, "example": 1000, "phonetic": 120, "notes": 2000}


def decode(raw: bytes) -> str:
    """UTF-8 with or without BOM. Excel for Windows in Brazil saves cp1252, so fall back to it."""
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            return raw.decode("cp1252")
        except UnicodeDecodeError as exc:
            raise AppError(400, "invalid_csv", "The file is not UTF-8 text.") from exc


def sniff_delimiter(text: str) -> str:
    """The delimiter (comma, semicolon or tab) that splits the first line into most columns."""
    first = next((line for line in text.splitlines() if line.strip()), "")
    best, best_columns = ",", 1
    for delimiter in DELIMITERS:
        columns = len(next(csv.reader([first], delimiter=delimiter), []))
        if columns > best_columns:
            best, best_columns = delimiter, columns
    return best


def parse_rows(text: str) -> Iterator[tuple[int, list[str]]]:
    """Yield ``(line number, cells)`` skipping blank lines."""
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=sniff_delimiter(text))
    for cells in reader:
        if any(cell.strip() for cell in cells):
            yield reader.line_num, [cell.strip() for cell in cells]


def _header_map(cells: list[str]) -> dict[str, int] | None:
    """Column positions when the first row is a header, ``None`` when it is data."""
    names = [re.sub(r"^﻿", "", cell).strip().casefold() for cell in cells]
    if "front" not in names and "back" not in names:
        return None
    if "front" not in names or "back" not in names:
        raise AppError(400, "invalid_csv", "The header needs both a 'front' and a 'back' column.")
    return {name: names.index(name) for name in COLUMNS if name in names}


def import_csv(session: Session, deck_id: int, raw: bytes, now: datetime) -> ImportResult:
    cards_service.require_deck(session, deck_id)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise AppError(413, "file_too_large", "The file is larger than 2 MB.")
    rows = parse_rows(decode(raw))
    first = next(rows, None)
    if first is None:
        raise AppError(400, "invalid_csv", "The file is empty.")
    header = _header_map(first[1])
    positions = header or {name: index for index, name in enumerate(COLUMNS)}
    pending: list[tuple[int, list[str]]] = [] if header else [first]
    pending.extend(rows)

    known = cards_service.existing_fronts(session, deck_id)
    drafts: list[CardDraft] = []
    errors: list[ImportError] = []
    skipped = 0

    def skip(line: int, message: str, reason: str) -> None:
        nonlocal skipped
        skipped += 1
        if len(errors) < MAX_REPORTED_ERRORS:
            errors.append(ImportError(line=line, message=message, reason=reason))

    for line, cells in pending:
        values = {
            name: (cells[index] if index < len(cells) else "") for name, index in positions.items()
        }
        if not values.get("front") or not values.get("back"):
            skip(line, "A card needs both a front and a back.", "invalid")
            continue
        too_long = next((n for n, v in values.items() if len(v) > LIMITS[n]), None)
        if too_long:
            skip(line, f"The {too_long} is longer than {LIMITS[too_long]} characters.", "invalid")
            continue
        key = cards_service.normalize_front(values["front"])
        if key in known:
            skip(line, f"Duplicate: '{values['front']}' is already in the deck.", "duplicate")
            continue
        known[key] = -1
        drafts.append(
            CardDraft(
                front=values["front"],
                back=values["back"],
                example=values.get("example"),
                phonetic=values.get("phonetic"),
                notes=values.get("notes"),
            )
        )
    if drafts:
        cards_service.create_cards(session, deck_id, drafts, now)
    return ImportResult(imported=len(drafts), skipped=skipped, errors=errors)


def export_csv(session: Session, deck_id: int) -> str:
    """Header plus one row per live card, ready to be written as UTF-8 with BOM."""
    cards_service.require_deck(session, deck_id)
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(COLUMNS)
    rows = session.scalars(
        select(Card).where(Card.deck_id == deck_id, Card.deleted_at.is_(None)).order_by(Card.id)
    )
    for card in rows:
        writer.writerow([card.front, card.back, card.example, card.phonetic, card.notes])
    return buffer.getvalue()


def filename_for(deck_name: str) -> str:
    """A safe ASCII file name such as ``lexi-phrasal-verbs.csv``."""
    slug = re.sub(r"[^a-z0-9]+", "-", deck_name.casefold()).strip("-")[:60]
    return f"lexi-{slug or 'deck'}.csv"
