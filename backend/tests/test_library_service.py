from __future__ import annotations

import json
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from lexi_api.clock import FixedClock
from lexi_api.config import DEFAULT_LIBRARY_DIR
from lexi_api.enums import CoverKey, DeckColor, Level, Topic
from lexi_api.errors import AppError
from lexi_api.models import Card, Deck
from lexi_api.services.library import Library, install, list_library
from tests.conftest import library_payload


def test_loads_the_topics_that_exist_and_skips_the_rest(library_dir: Path) -> None:
    library = Library(library_dir)
    assert len(library.decks) == 6  # work and tech only
    assert list(library.decks)[:3] == ["work-basic", "work-intermediate", "work-advanced"]
    assert library.get("tech-advanced").level is Level.ADVANCED


def test_missing_directory_is_an_empty_library(tmp_path: Path) -> None:
    assert Library(tmp_path / "nope").decks == {}


@pytest.mark.parametrize(
    "mutate",
    [
        lambda p: p["decks"].pop(),  # two decks only
        lambda p: p["decks"][0].update(key="work-advanced"),  # key does not match the level
        lambda p: p["decks"][0]["cards"][0].update(phonetic="meeting"),  # not IPA
        lambda p: p["decks"][0]["cards"][0].update(front=" padded "),
        lambda p: p["decks"][0]["cards"][0].update(extra="field"),
        lambda p: p["decks"][0]["cards"].__delitem__(slice(5, None)),  # fewer than 12 cards
        lambda p: p.update(topic="tech"),  # topic does not match the file name
        lambda p: p["decks"][1].update(level="basic"),  # two basic decks
    ],
)
def test_invalid_files_are_skipped(tmp_path: Path, mutate) -> None:  # type: ignore[no-untyped-def]
    payload = library_payload("work")
    mutate(payload)
    (tmp_path / "work.json").write_text(json.dumps(payload), encoding="utf-8")
    (tmp_path / "tech.json").write_text(json.dumps(library_payload("tech")), encoding="utf-8")
    library = Library(tmp_path)
    assert {deck.topic for deck in library.decks.values()} == {Topic.TECH}


def test_broken_json_is_skipped(tmp_path: Path) -> None:
    (tmp_path / "work.json").write_text("{not json", encoding="utf-8")
    assert Library(tmp_path).decks == {}


def test_the_shipped_library_is_complete_and_valid() -> None:
    library = Library(DEFAULT_LIBRARY_DIR)
    assert len(library.decks) == 24
    assert {deck.topic for deck in library.decks.values()} == set(Topic)
    assert all(len(deck.source.cards) >= 12 for deck in library.decks.values())


def test_listing_is_localized_and_shows_installation(
    session: Session, clock: FixedClock, library_dir: Path
) -> None:
    library = Library(library_dir)
    english = list_library(session, library, "en")
    assert english[0].name == "work basic"
    assert list_library(session, library, "pt-BR")[0].name == "work basic pt"
    first = english[0]
    assert (first.color, first.cover) == (DeckColor.SKY, CoverKey.WORK)
    assert (first.card_count, len(first.sample), first.installed) == (12, 3, False)
    assert first.sample[0].front == "work basic 0"

    deck = install(session, library, "work-basic", "en", clock.now())
    again = {entry.key: entry for entry in list_library(session, library, "en")}
    assert again["work-basic"].installed is True
    assert again["work-basic"].installed_deck_id == deck.id
    assert again["tech-basic"].installed_deck_id is None


def test_install_creates_a_deck_with_new_cards_in_order(
    session: Session, clock: FixedClock, library_dir: Path
) -> None:
    deck = install(session, Library(library_dir), "tech-intermediate", "pt-BR", clock.now())
    assert deck.name == "tech intermediate pt"
    assert (deck.topic, deck.level, deck.library_key) == (
        Topic.TECH,
        Level.INTERMEDIATE,
        "tech-intermediate",
    )
    assert (deck.color, deck.cover) == (DeckColor.GRAPE, CoverKey.TECH)
    cards = session.scalars(select(Card).where(Card.deck_id == deck.id).order_by(Card.id)).all()
    assert len(cards) == 12
    assert cards[0].front == "tech intermediate 0"
    assert cards[0].notes == "Uma nota."
    assert all(card.reps == 0 and card.due == clock.now() for card in cards)


def test_installing_twice_is_a_conflict(
    session: Session, clock: FixedClock, library_dir: Path
) -> None:
    library = Library(library_dir)
    deck = install(session, library, "work-basic", "en", clock.now())
    with pytest.raises(AppError) as error:
        install(session, library, "work-basic", "en", clock.now())
    assert error.value.status_code == 409
    assert error.value.detail() == {
        "code": "already_installed",
        "message": "This deck is already in your library.",
        "deck_id": deck.id,
    }
    assert len(session.scalars(select(Deck)).all()) == 1


def test_unknown_key_is_not_found(session: Session, clock: FixedClock, library_dir: Path) -> None:
    with pytest.raises(AppError) as error:
        install(session, Library(library_dir), "work-expert", "en", clock.now())
    assert error.value.status_code == 404
