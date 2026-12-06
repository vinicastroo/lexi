from __future__ import annotations

from datetime import UTC, datetime, timedelta
from itertools import pairwise

import pytest

from lexi_api.enums import Rating
from lexi_api.models import Card
from lexi_api.services.scheduler import CardScheduler, Schedule

NOW = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def review_schedule(stability: float, *, lapses: int = 0) -> Schedule:
    return Schedule(
        state=2,
        step=None,
        stability=stability,
        difficulty=5.0,
        due=NOW,
        last_review=NOW - timedelta(days=max(1, round(stability))),
        reps=6,
        lapses=lapses,
    )


def test_new_card_previews_follow_the_learning_steps() -> None:
    previews = CardScheduler().preview(Schedule.fresh(NOW), NOW)
    seconds = {r: int((p.due - NOW).total_seconds()) for r, p in previews.items()}
    assert seconds[Rating.AGAIN] == 60
    assert seconds[Rating.GOOD] == 600
    assert seconds[Rating.HARD] < seconds[Rating.GOOD]
    assert seconds[Rating.EASY] >= 86_400


@pytest.mark.parametrize("stability", [1.0, 4.0, 15.0, 60.0, 250.0])
def test_review_intervals_grow_with_the_rating(stability: float) -> None:
    previews = CardScheduler().preview(review_schedule(stability), NOW)
    due = [previews[rating].due for rating in Rating]
    assert due[0] < due[1] < due[2] < due[3]
    assert previews[Rating.AGAIN].state == 3  # relearning, back in 10 minutes
    assert previews[Rating.AGAIN].due - NOW == timedelta(minutes=10)


def test_good_answers_keep_stretching_the_interval() -> None:
    scheduler = CardScheduler()
    schedule = Schedule.fresh(NOW)
    moment = NOW
    intervals: list[timedelta] = []
    for _ in range(8):
        schedule = scheduler.review(schedule, Rating.GOOD, moment)
        intervals.append(schedule.due - moment)
        moment = schedule.due  # answer exactly when it is due
    review_intervals = intervals[2:]  # the first answers walk the learning steps
    assert schedule.state == 2
    assert all(a < b for a, b in pairwise(review_intervals))


def test_previews_are_stable_between_calls() -> None:
    scheduler = CardScheduler()
    first = scheduler.preview(review_schedule(30.0), NOW)
    second = scheduler.preview(review_schedule(30.0), NOW)
    assert {r: p.due for r, p in first.items()} == {r: p.due for r, p in second.items()}


def test_again_on_a_review_card_is_a_lapse() -> None:
    after = CardScheduler().review(review_schedule(20.0, lapses=1), Rating.AGAIN, NOW)
    assert after.lapses == 2
    assert after.state == 3
    assert after.reps == 7


def test_again_while_learning_is_not_a_lapse() -> None:
    scheduler = CardScheduler()
    learning = scheduler.review(Schedule.fresh(NOW), Rating.GOOD, NOW)
    assert learning.state == 1
    after = scheduler.review(learning, Rating.AGAIN, NOW + timedelta(minutes=10))
    assert after.lapses == 0
    assert after.reps == 2


def test_again_on_a_new_card_is_not_a_lapse() -> None:
    after = CardScheduler().review(Schedule.fresh(NOW), Rating.AGAIN, NOW)
    assert after.lapses == 0
    assert after.reps == 1
    assert after.due == NOW + timedelta(minutes=1)


def test_a_higher_desired_retention_means_shorter_intervals() -> None:
    schedule = review_schedule(40.0)
    relaxed = CardScheduler(0.80).preview(schedule, NOW)[Rating.GOOD].due
    strict = CardScheduler(0.97).preview(schedule, NOW)[Rating.GOOD].due
    assert strict < relaxed


def test_schedule_round_trips_through_a_card_row() -> None:
    schedule = review_schedule(12.0, lapses=2)
    card = Card(deck_id=1, front="a", back="b")
    schedule.apply_to(card)
    assert Schedule.of(card) == schedule
    assert not schedule.is_new
    assert Schedule.fresh(NOW).is_new
