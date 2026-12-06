from __future__ import annotations

from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from lexi_api.clock import FixedClock, StudyCalendar, Timing
from lexi_api.enums import Rating
from lexi_api.errors import AppError
from lexi_api.models import ReviewLog
from lexi_api.schemas import ReviewIn
from lexi_api.services import cards as cards_service
from lexi_api.services import decks, study
from lexi_api.services.scheduler import Schedule
from lexi_api.services.settings import UserSettings
from tests.factories import make_card, make_deck


def timing_of(clock: FixedClock, calendar: StudyCalendar) -> Timing:
    return Timing(clock.now(), calendar)


def test_queue_order_learning_then_review_then_new_then_learn_ahead(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    cards = {
        "new-b": make_card(session, deck, now, "new-b", created_at=now - timedelta(days=1)),
        "new-a": make_card(session, deck, now, "new-a", created_at=now - timedelta(days=2)),
        "review-late": make_card(
            session,
            deck,
            now,
            "review-late",
            reps=3,
            state=2,
            stability=5,
            due=now - timedelta(days=1),
        ),
        "review-early": make_card(
            session,
            deck,
            now,
            "review-early",
            reps=3,
            state=2,
            stability=5,
            due=now - timedelta(days=3),
        ),
        "learning": make_card(
            session, deck, now, "learning", reps=1, state=1, due=now - timedelta(minutes=1)
        ),
        "ahead": make_card(
            session, deck, now, "ahead", reps=1, state=1, due=now + timedelta(minutes=10)
        ),
        "later": make_card(
            session, deck, now, "later", reps=1, state=1, due=now + timedelta(minutes=45)
        ),
    }
    timing = timing_of(clock, calendar)
    prefs = UserSettings()
    order: list[str] = []
    for _ in range(10):
        card = study.pick_next(session, timing, None, decks.new_allowance(session, timing, prefs))
        if card is None:
            break
        order.append(card.front)
        card.deleted_at = now  # take it out of the queue
        session.commit()
    assert order == ["learning", "review-early", "review-late", "new-a", "new-b", "ahead"]
    assert cards["later"].deleted_at is None  # beyond the learn-ahead window, never offered


def test_counts_cover_each_part_of_the_queue(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    for index in range(3):
        make_card(session, deck, now, f"new{index}")
    make_card(session, deck, now, "r", reps=2, state=2, stability=4, due=now - timedelta(hours=1))
    make_card(session, deck, now, "l", reps=1, state=1, due=now - timedelta(minutes=1))
    make_card(session, deck, now, "a", reps=1, state=1, due=now + timedelta(minutes=15))
    result = study.next_card(session, timing_of(clock, calendar), UserSettings(), None)
    assert (result.counts.new, result.counts.learning, result.counts.review) == (3, 2, 1)
    assert result.card is not None
    assert result.card.card.front == "l"
    assert [i.rating for i in result.card.intervals] == [1, 2, 3, 4]
    assert result.next_due_at is None


def test_daily_new_card_allowance_is_global_and_resets_each_study_day(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    first, second = make_deck(session, now, "one"), make_deck(session, now, "two")
    for index in range(2):
        make_card(session, first, now, f"a{index}")
        make_card(session, second, now, f"b{index}")
    prefs = UserSettings(new_cards_per_day=2)
    for _ in range(2):
        card = study.next_card(session, timing_of(clock, calendar), prefs, None).card
        assert card is not None
        study.review(
            session,
            timing_of(clock, calendar),
            prefs,
            ReviewIn(card_id=card.card.id, rating=Rating.GOOD),
        )
    exhausted = study.next_card(session, timing_of(clock, calendar), prefs, None)
    assert exhausted.counts.new == 0
    # Two decks, two new cards each: only the learning cards remain (via learn-ahead).
    assert exhausted.card is not None
    assert exhausted.card.card.reps == 1
    assert (
        decks.counts_for(session, [first.id], timing_of(clock, calendar), prefs)[first.id].new == 0
    )

    clock.set(clock.now().replace(hour=3, minute=59) + timedelta(days=1))  # still yesterday
    assert study.next_card(session, timing_of(clock, calendar), prefs, None).counts.new == 0
    clock.advance(minutes=2)  # 04:01, a new study day
    assert study.next_card(session, timing_of(clock, calendar), prefs, None).counts.new == 2


def test_zero_new_cards_per_day_serves_no_new_cards(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    deck = make_deck(session, clock.now())
    make_card(session, deck, clock.now(), "fresh")
    result = study.next_card(
        session, timing_of(clock, calendar), UserSettings(new_cards_per_day=0), None
    )
    assert result.card is None
    assert result.counts.new == 0


def test_learn_ahead_window_decides_whether_a_learning_card_is_offered(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    soon = make_card(session, deck, now, "soon", reps=1, due=now + timedelta(minutes=19))
    result = study.next_card(session, timing_of(clock, calendar), UserSettings(), None)
    assert result.card is not None
    assert result.card.card.id == soon.id

    soon.due = now + timedelta(minutes=21)
    session.commit()
    result = study.next_card(session, timing_of(clock, calendar), UserSettings(), None)
    assert result.card is None
    assert result.next_due_at == now + timedelta(minutes=21)
    assert (result.counts.new, result.counts.learning, result.counts.review) == (0, 0, 0)


def test_deck_filter_and_unknown_deck(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    one, two = make_deck(session, now, "one"), make_deck(session, now, "two")
    make_card(session, one, now, "in-one")
    make_card(session, two, now, "in-two")
    result = study.next_card(session, timing_of(clock, calendar), UserSettings(), two.id)
    assert result.card is not None
    assert result.card.card.front == "in-two"
    assert result.card.deck.name == "two"
    assert result.counts.new == 1
    with pytest.raises(AppError) as error:
        study.next_card(session, timing_of(clock, calendar), UserSettings(), 999)
    assert error.value.code == "deck_not_found"


def test_soft_deleted_cards_never_appear(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    card = make_card(session, deck, now, "gone")
    cards_service.delete_card(session, card.id, now)
    result = study.next_card(session, timing_of(clock, calendar), UserSettings(), None)
    assert result.card is None
    assert result.counts.new == 0
    with pytest.raises(AppError) as error:
        study.review(
            session,
            timing_of(clock, calendar),
            UserSettings(),
            ReviewIn(card_id=card.id, rating=Rating.GOOD),
        )
    assert error.value.status_code == 404


def test_review_writes_a_log_with_the_undo_snapshot(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    card = make_card(session, make_deck(session, now), now, "x")
    before = Schedule.of(card)
    result = study.review(
        session,
        timing_of(clock, calendar),
        UserSettings(),
        ReviewIn(card_id=card.id, rating=Rating.GOOD, duration_ms=4200),
    )
    log = session.scalars(select(ReviewLog)).one()
    assert result.review_id == log.id
    assert (log.rating, log.was_new, log.duration_ms, log.state_before) == (3, True, 4200, 1)
    assert (log.prev_reps, log.prev_due, log.prev_stability) == (0, before.due, None)
    assert card.reps == 1
    assert card.last_review == now


def test_undo_restores_the_card_exactly_and_removes_the_log(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    card = make_card(
        session, make_deck(session, now), now, "x", reps=4, state=2, stability=12, due=now, lapses=1
    )
    before = Schedule.of(card)
    study.review(
        session,
        timing_of(clock, calendar),
        UserSettings(),
        ReviewIn(card_id=card.id, rating=Rating.AGAIN),
    )
    assert (card.lapses, card.state) == (2, 3)
    undone = study.undo(session, timing_of(clock, calendar))
    assert undone.card.id == card.id
    assert Schedule.of(card) == before
    assert session.scalars(select(ReviewLog)).all() == []


def test_undo_takes_back_only_the_latest_answer(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    first, second = make_card(session, deck, now, "a"), make_card(session, deck, now, "b")
    for card in (first, second):
        study.review(
            session,
            timing_of(clock, calendar),
            UserSettings(),
            ReviewIn(card_id=card.id, rating=Rating.GOOD),
        )
        clock.advance(seconds=10)
    assert study.undo(session, timing_of(clock, calendar)).card.id == second.id
    assert second.reps == 0
    assert first.reps == 1


def test_undo_with_nothing_to_undo_is_a_conflict(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    with pytest.raises(AppError) as error:
        study.undo(session, timing_of(clock, calendar))
    assert (error.value.status_code, error.value.code) == (409, "nothing_to_undo")


def test_undoing_a_new_card_gives_the_allowance_back(
    session: Session, clock: FixedClock, calendar: StudyCalendar
) -> None:
    now = clock.now()
    card = make_card(session, make_deck(session, now), now)
    prefs = UserSettings(new_cards_per_day=1)
    study.review(
        session, timing_of(clock, calendar), prefs, ReviewIn(card_id=card.id, rating=Rating.EASY)
    )
    assert decks.new_allowance(session, timing_of(clock, calendar), prefs) == 0
    study.undo(session, timing_of(clock, calendar))
    assert decks.new_allowance(session, timing_of(clock, calendar), prefs) == 1
