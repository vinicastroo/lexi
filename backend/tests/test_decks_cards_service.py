from __future__ import annotations

from datetime import timedelta

import pytest
from sqlalchemy import event, func, select
from sqlalchemy.orm import Session

from lexi_api.clock import FixedClock, Timing
from lexi_api.enums import CoverKey, DeckColor, Level, Topic
from lexi_api.errors import AppError
from lexi_api.models import Card, ReviewLog
from lexi_api.schemas import CardCreate, CardDraft, CardUpdate, DeckCreate, DeckUpdate
from lexi_api.services import cards, decks
from lexi_api.services.settings import UserSettings
from tests.factories import make_card, make_deck


def test_deck_counts_in_one_aggregate(session: Session, clock: FixedClock, timing: Timing) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    for index in range(3):
        make_card(session, deck, now, f"new{index}")
    make_card(
        session, deck, now, "due", reps=3, state=2, stability=30, due=now - timedelta(hours=1)
    )
    make_card(
        session, deck, now, "future", reps=3, state=2, stability=5, due=now + timedelta(days=2)
    )
    make_card(session, deck, now, "learn-soon", reps=1, due=now + timedelta(minutes=5))
    make_card(session, deck, now, "learn-late", reps=1, due=now + timedelta(minutes=50))
    gone = make_card(session, deck, now, "gone")
    gone.deleted_at = now
    session.commit()
    counts = decks.counts_for(session, [deck.id], timing, UserSettings(new_cards_per_day=2))[
        deck.id
    ]
    assert counts.model_dump(exclude={"next_due_at"}) == {
        "total": 7,
        "new": 2,  # capped by the daily allowance
        "learning": 2,
        "review_due": 1,
        "due_now": 2,  # the due review + the learning card inside the learn-ahead
        "mature": 1,
    }
    assert counts.next_due_at == now + timedelta(minutes=5)


def test_empty_deck_has_zero_counts(session: Session, clock: FixedClock, timing: Timing) -> None:
    deck = make_deck(session, clock.now())
    counts = decks.counts_for(session, [deck.id], timing, UserSettings())[deck.id]
    assert counts.total == 0
    assert counts.next_due_at is None
    assert decks.counts_for(session, [], timing, UserSettings()) == {}


def test_listing_decks_uses_a_constant_number_of_queries(
    session: Session, clock: FixedClock, timing: Timing
) -> None:
    now = clock.now()
    statements: list[str] = []
    event.listen(
        session.get_bind(), "before_cursor_execute", lambda *args: statements.append(args[2])
    )

    def queries_for_listing() -> int:
        statements.clear()
        decks.list_decks(session, timing, UserSettings())
        return len(statements)

    for index in range(2):
        make_card(session, make_deck(session, now, f"d{index}"), now)
    few = queries_for_listing()
    for index in range(2, 12):
        make_card(session, make_deck(session, now, f"d{index}"), now)
    assert queries_for_listing() == few


def test_deck_create_update_delete(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    deck = decks.create_deck(
        session,
        DeckCreate(
            name="  Phrasal verbs  ",
            description="  ",
            color=DeckColor.GRAPE,
            cover=CoverKey.BOOKS,
            topic=Topic.WORK,
            level=Level.BASIC,
        ),
        now,
    )
    assert (deck.name, deck.description) == ("Phrasal verbs", None)
    updated = decks.update_deck(
        session,
        deck.id,
        DeckUpdate.model_validate({"name": "Renamed", "topic": None, "level": None, "color": None}),
        now + timedelta(hours=1),
    )
    assert updated.name == "Renamed"
    assert updated.topic is None
    assert updated.color is DeckColor.GRAPE  # a color cannot be cleared
    assert updated.updated_at == now + timedelta(hours=1)

    make_card(session, deck, now)
    decks.delete_deck(session, deck.id)
    assert session.scalar(select(func.count()).select_from(Card)) == 0  # cascade
    with pytest.raises(AppError) as error:
        decks.get_deck(session, deck.id)
    assert error.value.code == "deck_not_found"


def test_deleting_a_deck_removes_its_review_logs(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    card = make_card(session, deck, now)
    session.add(
        ReviewLog(
            card_id=card.id,
            rating=3,
            reviewed_at=now,
            was_new=True,
            state_before=1,
            prev_state=1,
            prev_due=now,
            prev_reps=0,
            prev_lapses=0,
        )
    )
    session.commit()
    decks.delete_deck(session, deck.id)
    assert session.scalar(select(func.count()).select_from(ReviewLog)) == 0


# --- cards ------------------------------------------------------------------------------------


def test_create_cards_trim_and_blank_optional_fields(session: Session, clock: FixedClock) -> None:
    deck = make_deck(session, clock.now())
    card = cards.create_card(
        session,
        CardCreate(
            deck_id=deck.id, front="  bring up ", back=" mencionar ", example="  ", notes=" n "
        ),
        clock.now(),
    )
    assert (card.front, card.back, card.example, card.notes) == ("bring up", "mencionar", None, "n")
    assert cards.to_out(card).state.value == "new"
    assert card.due == clock.now()
    with pytest.raises(AppError) as error:
        cards.create_card(session, CardCreate(deck_id=999, front="a", back="b"), clock.now())
    assert error.value.code == "deck_not_found"


def test_bulk_create_keeps_order_and_is_all_or_nothing(session: Session, clock: FixedClock) -> None:
    deck = make_deck(session, clock.now())
    created = cards.create_cards(
        session,
        deck.id,
        [CardDraft(front="b", back="x"), CardDraft(front="a", back="y")],
        clock.now(),
    )
    assert [c.front for c in created] == ["b", "a"]
    assert created[0].id < created[1].id
    with pytest.raises(AppError):
        cards.create_cards(session, 999, [CardDraft(front="c", back="z")], clock.now())
    assert session.scalar(select(func.count()).select_from(Card)) == 2


def test_duplicates_ignore_case_spacing_and_deleted_cards(
    session: Session, clock: FixedClock
) -> None:
    deck = make_deck(session, clock.now())
    other = make_deck(session, clock.now(), "other")
    card = make_card(session, deck, clock.now(), "Bring   Up")
    assert cards.check_duplicate(session, deck.id, " bring up ") == card.id
    assert cards.check_duplicate(session, other.id, "bring up") is None
    cards.delete_card(session, card.id, clock.now())
    assert cards.check_duplicate(session, deck.id, "bring up") is None
    cards.restore_card(session, card.id)
    assert cards.check_duplicate(session, deck.id, "bring up") == card.id


def test_update_card_moves_between_decks_and_clears_optionals(
    session: Session, clock: FixedClock
) -> None:
    one, two = make_deck(session, clock.now(), "one"), make_deck(session, clock.now(), "two")
    card = make_card(session, one, clock.now(), "x", example="old", phonetic="/x/")
    patch = CardUpdate.model_validate({"deck_id": two.id, "example": None, "front": None})
    updated = cards.update_card(session, card.id, patch, clock.now() + timedelta(minutes=1))
    assert updated.deck_id == two.id
    assert updated.example is None
    assert updated.phonetic == "/x/"  # untouched
    assert updated.front == "x"  # null cannot clear the front
    with pytest.raises(AppError):
        cards.update_card(session, card.id, CardUpdate(deck_id=999), clock.now())


def test_reset_card_goes_back_to_new(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    card = make_card(
        session,
        make_deck(session, now),
        now,
        reps=7,
        state=2,
        stability=40,
        lapses=2,
        due=now + timedelta(days=9),
    )
    cards.reset_card(session, card.id, now)
    assert (card.reps, card.lapses, card.state, card.stability, card.due) == (0, 0, 1, None, now)
    assert cards.to_out(card).state.value == "new"


def test_soft_deleted_card_is_hidden_until_restored(session: Session, clock: FixedClock) -> None:
    card = make_card(session, make_deck(session, clock.now()), clock.now())
    cards.delete_card(session, card.id, clock.now())
    with pytest.raises(AppError) as error:
        cards.get_card(session, card.id)
    assert error.value.code == "card_not_found"
    assert cards.restore_card(session, card.id).deleted_at is None


def test_list_cards_search_sort_and_paging(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    make_card(
        session,
        deck,
        now,
        "banana",
        reps=2,
        state=2,
        due=now + timedelta(days=3),
        created_at=now - timedelta(days=3),
    )
    make_card(
        session,
        deck,
        now,
        "Apple",
        reps=2,
        state=2,
        due=now + timedelta(days=1),
        created_at=now - timedelta(days=2),
    )
    make_card(session, deck, now, "cherry", created_at=now - timedelta(days=1))
    make_card(session, deck, now, "ação 100%", created_at=now, example="Uma Ação_")

    def fronts(**kwargs: object) -> list[str]:
        params: dict[str, object] = {"q": None, "sort": "next_review", "offset": 0, "limit": 100}
        params.update(kwargs)
        return [c.front for c in cards.list_cards(session, deck.id, **params).items]  # type: ignore[arg-type]

    assert fronts() == ["Apple", "banana", "cherry", "ação 100%"]  # studied first, new last
    assert fronts(sort="newest") == ["ação 100%", "cherry", "Apple", "banana"]
    assert fronts(sort="alphabetical") == ["Apple", "ação 100%", "banana", "cherry"]
    assert fronts(q="APPLE") == ["Apple"]
    assert fronts(q="AÇÃO") == ["ação 100%"]  # accents are case-folded, not just ASCII
    assert len(fronts(q="back of")) == 4  # matches the back text too
    assert fronts(q="100%") == ["ação 100%"]  # % is literal
    assert fronts(q="_") == ["ação 100%"]  # so is _
    assert fronts(q="  ") != []
    page = cards.list_cards(session, deck.id, q=None, sort="alphabetical", offset=1, limit=2)
    assert (page.total, page.offset, page.limit, len(page.items)) == (4, 1, 2, 2)
    assert [c.front for c in page.items] == ["ação 100%", "banana"]
    with pytest.raises(AppError):
        cards.list_cards(session, 999, q=None, sort="newest", offset=0, limit=10)


def test_reset_all_progress_and_recent_fronts(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    card = make_card(session, deck, now, "a", reps=3, state=2, stability=10, lapses=1)
    make_card(session, deck, now, "b")
    session.add(
        ReviewLog(
            card_id=card.id,
            rating=3,
            reviewed_at=now,
            was_new=False,
            state_before=2,
            prev_state=2,
            prev_due=now,
            prev_reps=2,
            prev_lapses=1,
        )
    )
    session.commit()
    cards.reset_all_progress(session, now + timedelta(days=1))
    session.refresh(card)
    assert (card.reps, card.lapses, card.stability) == (0, 0, None)
    assert session.scalar(select(func.count()).select_from(ReviewLog)) == 0
    assert cards.recent_fronts(session, deck.id, 1) == ["b"]
    assert cards.recent_fronts(session, deck.id, 5) == ["b", "a"]
