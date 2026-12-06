# ruff: noqa: RUF001
from __future__ import annotations

import pytest
from sqlalchemy.orm import Session

from lexi_api.clock import FixedClock
from lexi_api.errors import AppError
from lexi_api.schemas import CardDraft, ImportResult
from lexi_api.services import cards as cards_service
from lexi_api.services import csv_io
from tests.factories import make_deck


@pytest.fixture
def deck_id(session: Session, clock: FixedClock) -> int:
    return make_deck(session, clock.now()).id


def run(session: Session, deck_id: int, clock: FixedClock, content: str | bytes) -> ImportResult:
    raw = content if isinstance(content, bytes) else content.encode("utf-8")
    return csv_io.import_csv(session, deck_id, raw, clock.now())


def fronts(session: Session, deck_id: int) -> list[str]:
    page = cards_service.list_cards(session, deck_id, q=None, sort="newest", offset=0, limit=500)
    return sorted(card.front for card in page.items)


@pytest.mark.parametrize("delimiter", [",", ";", "\t"])
def test_delimiters_are_sniffed(
    session: Session, clock: FixedClock, deck_id: int, delimiter: str
) -> None:
    rows = ["front", "back", "example"], ["bring up", "mencionar", "He brought it up."]
    content = "\n".join(delimiter.join(row) for row in rows)
    result = run(session, deck_id, clock, content)
    assert (result.imported, result.skipped, result.errors) == (1, 0, [])
    card = cards_service.list_cards(session, deck_id, q=None, sort="newest", offset=0, limit=5)
    assert card.items[0].example == "He brought it up."


def test_utf8_bom_and_header_in_any_order(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    content = "﻿notes,Back,FRONT,phonetic\numa nota,reunião,meeting,/ˈmiːtɪŋ/\n"
    result = run(session, deck_id, clock, content.encode("utf-8"))
    assert result.imported == 1
    card = cards_service.list_cards(
        session, deck_id, q=None, sort="newest", offset=0, limit=5
    ).items[0]
    assert (card.front, card.back, card.notes, card.phonetic) == (
        "meeting",
        "reunião",
        "uma nota",
        "/ˈmiːtɪŋ/",
    )


def test_without_a_header_columns_follow_the_default_order(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    result = run(
        session, deck_id, clock, "meeting,reunião,See you at the meeting.,/x/,nota\nlunch,almoço\n"
    )
    assert result.imported == 2
    assert fronts(session, deck_id) == ["lunch", "meeting"]


def test_quoted_fields_with_delimiters_and_line_breaks(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    content = 'front,back\n"hello, world","olá, mundo"\n"two\nlines",duas linhas\n'
    result = run(session, deck_id, clock, content)
    assert result.imported == 2
    assert "two\nlines" in fronts(session, deck_id)


def test_cp1252_files_from_excel_are_accepted(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    result = run(session, deck_id, clock, "front;back\nlunch;almoço\n".encode("cp1252"))
    assert result.imported == 1
    card = cards_service.list_cards(
        session, deck_id, q=None, sort="newest", offset=0, limit=5
    ).items[0]
    assert card.back == "almoço"


def test_duplicates_are_skipped_and_reported(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    cards_service.create_cards(
        session, deck_id, [CardDraft(front="Meeting", back="x")], clock.now()
    )
    content = "front,back\nmeeting,reunião\nlunch,almoço\nLunch ,almoço de novo\n"
    result = run(session, deck_id, clock, content)
    assert (result.imported, result.skipped) == (1, 2)
    assert [(e.line, e.reason) for e in result.errors] == [(2, "duplicate"), (4, "duplicate")]
    assert "already in the deck" in result.errors[0].message


def test_bad_rows_are_reported_with_their_line_number(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    content = f"front,back\nok,certo\nonly front,\n,only back\n{'x' * 501},too long\nfine,bom\n"
    result = run(session, deck_id, clock, content)
    assert (result.imported, result.skipped) == (2, 3)
    assert [(e.line, e.reason) for e in result.errors] == [
        (3, "invalid"),
        (4, "invalid"),
        (5, "invalid"),
    ]
    assert "longer than 500" in result.errors[2].message


def test_only_fifty_errors_are_listed_but_all_rows_count(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    content = "front,back\n" + "\n".join(f"word{i}," for i in range(80))
    result = run(session, deck_id, clock, content)
    assert (result.imported, result.skipped, len(result.errors)) == (0, 80, 50)


def test_blank_lines_are_ignored(session: Session, clock: FixedClock, deck_id: int) -> None:
    result = run(session, deck_id, clock, "front,back\n\n,\na,b\n\n")
    assert (result.imported, result.skipped) == (1, 0)


@pytest.mark.parametrize(
    ("content", "message"),
    [
        (b"", "empty"),
        (b"\n\n", "empty"),
        (b"front,example\nx,y\n", "both"),
        (b"back,example\nx,y\n", "both"),
    ],
)
def test_invalid_files(
    session: Session, clock: FixedClock, deck_id: int, content: bytes, message: str
) -> None:
    with pytest.raises(AppError) as error:
        run(session, deck_id, clock, content)
    assert (error.value.status_code, error.value.code) == (400, "invalid_csv")
    assert message in error.value.message


def test_too_large_and_unknown_deck(session: Session, clock: FixedClock, deck_id: int) -> None:
    with pytest.raises(AppError) as error:
        csv_io.import_csv(session, deck_id, b"x" * (csv_io.MAX_UPLOAD_BYTES + 1), clock.now())
    assert (error.value.status_code, error.value.code) == (413, "file_too_large")
    with pytest.raises(AppError) as missing:
        csv_io.import_csv(session, 999, b"front,back\na,b", clock.now())
    assert missing.value.code == "deck_not_found"


def test_undecodable_bytes(session: Session, clock: FixedClock, deck_id: int) -> None:
    with pytest.raises(AppError) as error:
        run(session, deck_id, clock, b"front,back\n\x81\x8d\x8f,\x90\n")
    assert error.value.code == "invalid_csv"


def test_export_has_header_and_round_trips(
    session: Session, clock: FixedClock, deck_id: int
) -> None:
    run(session, deck_id, clock, 'front,back,example\n"a, b",c d,"say ""hi"""\nx,y,\n')
    text = csv_io.export_csv(session, deck_id)
    assert text.splitlines()[0] == "front,back,example,phonetic,notes"
    other = make_deck(session, clock.now(), "copy").id
    again = run(session, other, clock, text)
    assert again.imported == 2
    assert fronts(session, other) == ["a, b", "x"]


def test_export_skips_deleted_cards(session: Session, clock: FixedClock, deck_id: int) -> None:
    run(session, deck_id, clock, "front,back\na,b\nc,d\n")
    first = cards_service.list_cards(
        session, deck_id, q=None, sort="newest", offset=0, limit=5
    ).items[0]
    cards_service.delete_card(session, first.id, clock.now())
    assert len(csv_io.export_csv(session, deck_id).splitlines()) == 2


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("Phrasal verbs", "lexi-phrasal-verbs.csv"),
        ("Ação & reação!", "lexi-a-o-rea-o.csv"),
        ("你好", "lexi-deck.csv"),
    ],
)
def test_filename_is_ascii_safe(name: str, expected: str) -> None:
    assert csv_io.filename_for(name) == expected
