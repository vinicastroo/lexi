"""FSRS scheduling behind a small, database-free interface."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

from fsrs import Card as FsrsCard
from fsrs import Rating as FsrsRating
from fsrs import Scheduler as FsrsScheduler
from fsrs import State as FsrsState

from ..enums import Rating
from ..models import FSRS_REVIEW, Card

LEARNING_STEPS = (timedelta(minutes=1), timedelta(minutes=10))
RELEARNING_STEPS = (timedelta(minutes=10),)
MAXIMUM_INTERVAL_DAYS = 36500


@dataclass(frozen=True)
class Schedule:
    """The scheduling state of a card, exactly the columns stored in the database."""

    state: int
    step: int | None
    stability: float | None
    difficulty: float | None
    due: datetime
    last_review: datetime | None
    reps: int
    lapses: int

    @property
    def is_new(self) -> bool:
        return self.reps == 0

    @classmethod
    def of(cls, card: Card) -> Schedule:
        return cls(
            state=card.state,
            step=card.step,
            stability=card.stability,
            difficulty=card.difficulty,
            due=card.due,
            last_review=card.last_review,
            reps=card.reps,
            lapses=card.lapses,
        )

    @classmethod
    def fresh(cls, now: datetime) -> Schedule:
        """A brand new card: learning, step 0, due right away."""
        return cls(int(FsrsState.Learning), 0, None, None, now, None, 0, 0)

    def apply_to(self, card: Card) -> None:
        card.state = self.state
        card.step = self.step
        card.stability = self.stability
        card.difficulty = self.difficulty
        card.due = self.due
        card.last_review = self.last_review
        card.reps = self.reps
        card.lapses = self.lapses


class CardScheduler:
    """Wraps ``fsrs.Scheduler``. Reviews use fuzzing (unless disabled); previews never do."""

    def __init__(self, desired_retention: float = 0.9, *, fuzzing: bool = True) -> None:
        self._real = self._build(desired_retention, fuzzing=fuzzing)
        self._preview = self._build(desired_retention, fuzzing=False)

    @staticmethod
    def _build(desired_retention: float, *, fuzzing: bool) -> FsrsScheduler:
        return FsrsScheduler(
            desired_retention=desired_retention,
            learning_steps=LEARNING_STEPS,
            relearning_steps=RELEARNING_STEPS,
            maximum_interval=MAXIMUM_INTERVAL_DAYS,
            enable_fuzzing=fuzzing,
        )

    @staticmethod
    def _to_fsrs(schedule: Schedule, now: datetime) -> FsrsCard:
        if schedule.is_new:
            return FsrsCard(due=now)
        return FsrsCard(
            state=FsrsState(schedule.state),
            step=schedule.step,
            stability=schedule.stability,
            difficulty=schedule.difficulty,
            due=schedule.due,
            last_review=schedule.last_review,
        )

    def _run(
        self, scheduler: FsrsScheduler, schedule: Schedule, rating: Rating, now: datetime
    ) -> Schedule:
        card, _log = scheduler.review_card(
            self._to_fsrs(schedule, now), FsrsRating(int(rating)), review_datetime=now
        )
        lapsed = rating is Rating.AGAIN and schedule.state == FSRS_REVIEW and not schedule.is_new
        return Schedule(
            state=int(card.state),
            step=card.step,
            stability=card.stability,
            difficulty=card.difficulty,
            due=card.due,
            last_review=card.last_review,
            reps=schedule.reps + 1,
            lapses=schedule.lapses + (1 if lapsed else 0),
        )

    def review(self, schedule: Schedule, rating: Rating, now: datetime) -> Schedule:
        return self._run(self._real, schedule, rating, now)

    def preview(self, schedule: Schedule, now: datetime) -> dict[Rating, Schedule]:
        """What each of the four answers would do, with no fuzzing so it is stable on screen."""
        return {rating: self._run(self._preview, schedule, rating, now) for rating in Rating}
