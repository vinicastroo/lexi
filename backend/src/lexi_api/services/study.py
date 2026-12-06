"""The study queue, answering a card and undoing the last answer."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from ..clock import Timing
from ..errors import AppError
from ..models import FSRS_REVIEW, Card, Deck, ReviewLog
from ..schemas import (
    DeckRef,
    IntervalPreview,
    ReviewIn,
    ReviewOut,
    StudyCard,
    StudyCounts,
    StudyNext,
    UndoOut,
)
from . import cards as cards_service
from . import decks as decks_service
from .scheduler import CardScheduler, Schedule
from .settings import UserSettings


def _live(deck_id: int | None) -> Select[Any]:
    stmt = select(Card).where(Card.deleted_at.is_(None))
    return stmt.where(Card.deck_id == deck_id) if deck_id is not None else stmt


def _learning_due(deck_id: int | None, until: datetime) -> Select[Any]:
    return _live(deck_id).where(decks_service.learning_filter(), Card.due <= until)


def _count(session: Session, stmt: Select[Any]) -> int:
    return session.scalar(select(func.count()).select_from(stmt.subquery())) or 0


def study_counts(
    session: Session, timing: Timing, prefs: UserSettings, deck_id: int | None
) -> StudyCounts:
    ahead = timing.now + timing.learn_ahead
    new_available = _count(session, _live(deck_id).where(Card.reps == 0))
    review = _count(
        session,
        _live(deck_id).where(Card.state == FSRS_REVIEW, Card.reps > 0, Card.due <= timing.now),
    )
    learning = _count(session, _learning_due(deck_id, ahead))
    allowance = decks_service.new_allowance(session, timing, prefs)
    return StudyCounts(new=min(new_available, allowance), learning=learning, review=review)


def pick_next(session: Session, timing: Timing, deck_id: int | None, allowance: int) -> Card | None:
    """The queue order from the plan: learning, review, new (while allowed), learn-ahead."""
    now = timing.now
    steps: list[Select[Any]] = [
        _learning_due(deck_id, now).order_by(Card.due, Card.id),
        _live(deck_id)
        .where(Card.state == FSRS_REVIEW, Card.reps > 0, Card.due <= now)
        .order_by(Card.due, Card.id),
    ]
    if allowance > 0:
        steps.append(_live(deck_id).where(Card.reps == 0).order_by(Card.created_at, Card.id))
    steps.append(_learning_due(deck_id, now + timing.learn_ahead).order_by(Card.due, Card.id))
    for stmt in steps:
        card: Card | None = session.scalars(stmt.limit(1)).first()
        if card is not None:
            return card
    return None


def next_due_at(session: Session, timing: Timing, deck_id: int | None) -> datetime | None:
    return session.scalar(
        select(func.min(Card.due)).where(
            Card.deleted_at.is_(None),
            Card.reps > 0,
            Card.due > timing.now,
            *([Card.deck_id == deck_id] if deck_id is not None else []),
        )
    )


def build_study_card(
    session: Session, card: Card, scheduler: CardScheduler, timing: Timing
) -> StudyCard:
    deck = session.get(Deck, card.deck_id)
    assert deck is not None
    preview = scheduler.preview(Schedule.of(card), timing.now)
    intervals = [
        IntervalPreview(
            rating=rating,
            due=result.due,
            seconds=max(0, int((result.due - timing.now).total_seconds())),
        )
        for rating, result in preview.items()
    ]
    return StudyCard(
        card=cards_service.to_out(card),
        deck=DeckRef(id=deck.id, name=deck.name, color=deck.color, cover=deck.cover),
        intervals=intervals,
    )


def next_card(
    session: Session, timing: Timing, prefs: UserSettings, deck_id: int | None
) -> StudyNext:
    if deck_id is not None:
        cards_service.require_deck(session, deck_id)
    counts = study_counts(session, timing, prefs, deck_id)
    allowance = decks_service.new_allowance(session, timing, prefs)
    card = pick_next(session, timing, deck_id, allowance)
    if card is None:
        upcoming = next_due_at(session, timing, deck_id)
        return StudyNext(card=None, counts=counts, next_due_at=upcoming)
    scheduler = CardScheduler(prefs.desired_retention)
    return StudyNext(
        card=build_study_card(session, card, scheduler, timing), counts=counts, next_due_at=None
    )


def review(
    session: Session,
    timing: Timing,
    prefs: UserSettings,
    data: ReviewIn,
    scheduler: CardScheduler | None = None,
) -> ReviewOut:
    card = cards_service.get_card(session, data.card_id)
    scheduler = scheduler or CardScheduler(prefs.desired_retention)
    before = Schedule.of(card)
    after = scheduler.review(before, data.rating, timing.now)
    log = ReviewLog(
        card_id=card.id,
        rating=int(data.rating),
        reviewed_at=timing.now,
        duration_ms=data.duration_ms,
        was_new=before.is_new,
        state_before=before.state,
        prev_state=before.state,
        prev_step=before.step,
        prev_stability=before.stability,
        prev_difficulty=before.difficulty,
        prev_due=before.due,
        prev_last_review=before.last_review,
        prev_reps=before.reps,
        prev_lapses=before.lapses,
    )
    session.add(log)
    after.apply_to(card)
    card.updated_at = timing.now
    session.commit()
    return ReviewOut(review_id=log.id, card=cards_service.to_out(card))


def undo(session: Session, timing: Timing) -> UndoOut:
    log = session.scalars(
        select(ReviewLog).order_by(ReviewLog.reviewed_at.desc(), ReviewLog.id.desc()).limit(1)
    ).first()
    if log is None:
        raise AppError(409, "nothing_to_undo", "There is no answer to undo.")
    card = cards_service.get_card(session, log.card_id, include_deleted=True)
    Schedule(
        state=log.prev_state,
        step=log.prev_step,
        stability=log.prev_stability,
        difficulty=log.prev_difficulty,
        due=log.prev_due,
        last_review=log.prev_last_review,
        reps=log.prev_reps,
        lapses=log.prev_lapses,
    ).apply_to(card)
    card.updated_at = timing.now
    session.delete(log)
    session.commit()
    return UndoOut(card=cards_service.to_out(card))
