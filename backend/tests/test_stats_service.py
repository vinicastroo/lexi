from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy.orm import Session

from lexi_api.clock import FixedClock, StudyCalendar, Timing
from lexi_api.enums import Rating
from lexi_api.models import Card, ReviewLog
from lexi_api.services import stats
from lexi_api.services.settings import UserSettings
from tests.factories import make_card, make_deck


def at(*args: int) -> datetime:
    return datetime(*args, tzinfo=UTC)


def add_log(
    session: Session,
    card: Card,
    moment: datetime,
    rating: Rating = Rating.GOOD,
    *,
    was_new: bool = False,
    state_before: int = 2,
    duration_ms: int | None = None,
) -> None:
    session.add(
        ReviewLog(
            card_id=card.id,
            rating=int(rating),
            reviewed_at=moment,
            duration_ms=duration_ms,
            was_new=was_new,
            state_before=state_before,
            prev_state=state_before,
            prev_step=None,
            prev_stability=None,
            prev_difficulty=None,
            prev_due=moment,
            prev_last_review=None,
            prev_reps=0,
            prev_lapses=0,
        )
    )
    session.commit()


@pytest.fixture
def card(session: Session, clock: FixedClock) -> Card:
    return make_card(session, make_deck(session, clock.now()), clock.now(), "x", reps=3, state=2)


def day(offset: int) -> date:
    return date(2026, 3, 10) + timedelta(days=offset)


# --- streak ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("studied", "current", "best", "studied_today", "at_risk"),
    [
        ([], 0, 0, False, False),
        ([0], 1, 1, True, False),
        ([-1], 1, 1, False, True),  # yesterday only: still alive, at risk
        ([-2], 0, 1, False, False),  # missed yesterday: broken
        ([-3, -2, -1, 0], 4, 4, True, False),
        ([-6, -5, -4, -3, -1, 0], 2, 4, True, False),  # best run is in the past
        ([-4, -3, -2, -1], 4, 4, False, True),
    ],
)
def test_compute_streak(
    studied: list[int], current: int, best: int, studied_today: bool, at_risk: bool
) -> None:
    result = stats.compute_streak({day(o) for o in studied}, day(0))
    assert (result.current, result.best, result.studied_today, result.at_risk) == (
        current,
        best,
        studied_today,
        at_risk,
    )


def test_streak_counts_late_night_reviews_for_the_day_that_is_ending(
    session: Session, card: Card, calendar: StudyCalendar
) -> None:
    add_log(session, card, at(2026, 3, 8, 12))
    add_log(session, card, at(2026, 3, 9, 23, 30))
    add_log(session, card, at(2026, 3, 10, 3, 30))  # 03:30 still belongs to March 9
    late = Timing(at(2026, 3, 10, 3, 45), calendar)
    result = stats.streak(session, late)
    assert (result.current, result.best, result.studied_today) == (2, 2, True)

    morning = Timing(at(2026, 3, 10, 4, 0), calendar)  # a new study day, nothing yet
    result = stats.streak(session, morning)
    assert (result.current, result.studied_today, result.at_risk) == (2, False, True)


def test_streak_uses_the_configured_timezone(session: Session, card: Card) -> None:
    sao_paulo = StudyCalendar.from_name("America/Sao_Paulo", 4)  # UTC-3
    add_log(session, card, at(2026, 3, 9, 15))
    add_log(session, card, at(2026, 3, 10, 6, 30))  # 03:30 local: still March 9
    now = Timing(at(2026, 3, 10, 12), sao_paulo)
    result = stats.streak(session, now)
    assert (result.current, result.best, result.studied_today) == (1, 1, False)
    assert result.at_risk is True
    utc = Timing(at(2026, 3, 10, 12), StudyCalendar.from_name("UTC", 4))
    assert stats.streak(session, utc).current == 2  # in UTC the same logs fall on two days


# --- today ------------------------------------------------------------------------------------


def test_today_stats_cover_only_the_current_study_day(
    session: Session, card: Card, timing: Timing
) -> None:
    add_log(session, card, at(2026, 3, 10, 3, 59), duration_ms=1000)  # yesterday's day
    add_log(session, card, at(2026, 3, 10, 5), was_new=True, duration_ms=2000)
    add_log(session, card, at(2026, 3, 10, 6), Rating.AGAIN, duration_ms=3000)
    add_log(session, card, at(2026, 3, 10, 7))
    result = stats.today_stats(session, timing, UserSettings(daily_goal=3))
    assert (result.reviews, result.new_learned, result.again, result.time_ms) == (3, 1, 1, 5000)
    assert (result.goal, result.goal_met) == (3, True)
    assert stats.today_stats(session, timing, UserSettings(daily_goal=4)).goal_met is False


# --- retention ----------------------------------------------------------------------------------


def test_retention_needs_ten_reviews(session: Session, card: Card, timing: Timing) -> None:
    for minute in range(9):
        add_log(session, card, at(2026, 3, 10, 6, minute))
    result = stats.retention(session, timing)
    assert (result.rate, result.sample) == (None, 9)
    add_log(session, card, at(2026, 3, 10, 7), Rating.AGAIN)
    result = stats.retention(session, timing)
    assert result.sample == 10
    assert result.rate == pytest.approx(0.9)


def test_retention_ignores_learning_reviews_and_old_history(
    session: Session, card: Card, timing: Timing
) -> None:
    for minute in range(10):
        add_log(session, card, at(2026, 3, 10, 6, minute))
        add_log(session, card, at(2026, 3, 10, 6, minute), Rating.AGAIN, state_before=1)
        add_log(session, card, at(2026, 1, 1, 6, minute), Rating.AGAIN)  # 68 days ago
    result = stats.retention(session, timing)
    assert (result.rate, result.sample) == (1.0, 10)


# --- breakdown ----------------------------------------------------------------------------------


def test_card_breakdown(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    make_card(session, deck, now, "new")
    make_card(session, deck, now, "learning", reps=1, state=1)
    make_card(session, deck, now, "relearning", reps=5, state=3)
    make_card(session, deck, now, "young", reps=5, state=2, stability=20.9)
    make_card(session, deck, now, "mature", reps=5, state=2, stability=21)
    deleted = make_card(session, deck, now, "deleted")
    deleted.deleted_at = now
    session.commit()
    result = stats.card_breakdown(session)
    assert result.model_dump() == {"total": 5, "new": 1, "learning": 2, "young": 1, "mature": 1}


# --- activity and forecast ----------------------------------------------------------------------


def test_activity_zero_fills_and_runs_oldest_first(
    session: Session, card: Card, timing: Timing
) -> None:
    for _ in range(3):
        add_log(session, card, at(2026, 3, 9, 10))
    add_log(session, card, at(2026, 3, 10, 5))
    add_log(session, card, at(2026, 3, 3, 3))  # a month-day outside the 5-day window
    result = stats.activity(session, timing, 5)
    assert [d.date for d in result] == [day(o) for o in range(-4, 1)]
    assert [d.reviews for d in result] == [0, 0, 0, 3, 1]


def test_forecast_puts_overdue_on_day_zero_and_zero_fills(
    session: Session, clock: FixedClock, timing: Timing
) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    make_card(session, deck, now, "overdue", reps=2, state=2, due=now - timedelta(days=5))
    make_card(session, deck, now, "later-today", reps=2, state=2, due=now + timedelta(hours=3))
    make_card(session, deck, now, "in-two-days", reps=2, state=2, due=now + timedelta(days=2))
    make_card(session, deck, now, "beyond", reps=2, state=2, due=now + timedelta(days=30))
    make_card(session, deck, now, "new")  # new cards are not part of the forecast
    gone = make_card(session, deck, now, "gone", reps=2, state=2, due=now)
    gone.deleted_at = now
    session.commit()
    result = stats.forecast(session, timing, 4)
    assert [d.date for d in result] == [day(o) for o in range(4)]
    assert [d.due for d in result] == [2, 0, 1, 0]


# --- hardest and session ------------------------------------------------------------------------


def test_hardest_orders_by_lapses_then_again_rate(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    deck = make_deck(session, now)
    easy = make_card(session, deck, now, "no-lapses", reps=3, state=2)
    worst = make_card(session, deck, now, "worst", reps=9, state=2, lapses=4)
    tie_low = make_card(session, deck, now, "tie-low", reps=5, state=2, lapses=2)
    tie_high = make_card(session, deck, now, "tie-high", reps=5, state=2, lapses=2)
    unlogged = make_card(session, deck, now, "unlogged", reps=5, state=2, lapses=1)
    for _ in range(4):
        add_log(session, tie_low, now)
    add_log(session, tie_low, now, Rating.AGAIN)  # 1 of 5
    add_log(session, tie_high, now, Rating.AGAIN)
    add_log(session, tie_high, now)  # 1 of 2
    add_log(session, easy, now)
    result = stats.hardest(session, 10)
    assert [c.front for c in result] == ["worst", "tie-high", "tie-low", "unlogged"]
    assert [c.lapses for c in result] == [4, 2, 2, 1]
    assert result[1].again_rate == pytest.approx(0.5)
    assert result[2].again_rate == pytest.approx(0.2)
    assert result[3].again_rate == 0.0
    assert worst.id == result[0].id
    assert len(stats.hardest(session, 2)) == 2
    assert unlogged.front == "unlogged"


def test_session_summary(session: Session, clock: FixedClock) -> None:
    now = clock.now()
    one, two = make_deck(session, now, "one"), make_deck(session, now, "two")
    in_one = make_card(session, one, now, "a")
    in_two = make_card(session, two, now, "b")
    add_log(session, in_one, now - timedelta(hours=2))  # before the session
    add_log(session, in_one, now, was_new=True, duration_ms=1500)
    add_log(session, in_one, now, Rating.AGAIN, duration_ms=500)
    add_log(session, in_two, now, Rating.EASY, duration_ms=2000)
    everything = stats.session_summary(session, now - timedelta(hours=1))
    assert everything.model_dump() == {
        "reviews": 3,
        "again": 1,
        "accuracy": pytest.approx(2 / 3),
        "new_learned": 1,
        "time_ms": 4000,
    }
    only_two = stats.session_summary(session, now - timedelta(hours=1), two.id)
    assert (only_two.reviews, only_two.accuracy) == (1, 1.0)
    empty = stats.session_summary(session, now + timedelta(hours=1))
    assert (empty.reviews, empty.accuracy, empty.time_ms) == (0, None, 0)


def test_overview_ties_it_together(session: Session, card: Card, timing: Timing) -> None:
    add_log(session, card, at(2026, 3, 10, 6))
    result = stats.overview(session, timing, UserSettings())
    assert result.streak.current == 1
    assert result.today.reviews == 1
    assert result.retention.rate is None
    assert result.cards.total == 1
