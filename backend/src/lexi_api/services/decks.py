"""Deck CRUD and the per-deck counts (one aggregate query, no N+1)."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime
from typing import Any

from sqlalchemy import ColumnElement, Select, and_, case, func, select, type_coerce
from sqlalchemy.orm import Session

from ..clock import Timing
from ..errors import not_found
from ..models import FSRS_REVIEW, Card, Deck, ReviewLog, UTCDateTime
from ..schemas import DeckCounts, DeckCreate, DeckOut, DeckUpdate
from .settings import UserSettings

MATURE_STABILITY_DAYS = 21.0
LEARNING_STATES = (1, 3)  # fsrs.State.Learning, fsrs.State.Relearning


def learning_filter() -> ColumnElement[bool]:
    """Cards in (re)learning that have been answered at least once."""
    return and_(Card.reps > 0, Card.state.in_(LEARNING_STATES))


def new_allowance(session: Session, timing: Timing, prefs: UserSettings) -> int:
    """New cards that can still be introduced today (global, across all decks)."""
    answered = session.scalar(
        select(func.count())
        .select_from(ReviewLog)
        .where(
            ReviewLog.was_new.is_(True),
            ReviewLog.reviewed_at >= timing.day_start,
            ReviewLog.reviewed_at < timing.day_end,
        )
    )
    return max(0, prefs.new_cards_per_day - (answered or 0))


def _count(condition: ColumnElement[bool]) -> ColumnElement[int]:
    return func.coalesce(func.sum(case((condition, 1), else_=0)), 0)


def _counts_query(timing: Timing) -> Select[*tuple[Any, ...]]:
    now = timing.now
    ahead = now + timing.learn_ahead
    learning = learning_filter()
    return select(
        Card.deck_id,
        func.count(Card.id),
        _count(Card.reps == 0),
        _count(learning),
        _count(and_(Card.state == FSRS_REVIEW, Card.reps > 0, Card.due <= now)),
        _count(and_(learning, Card.due <= ahead)),
        _count(
            and_(Card.state == FSRS_REVIEW, Card.reps > 0, Card.stability >= MATURE_STABILITY_DAYS)
        ),
        type_coerce(
            func.min(case((and_(Card.reps > 0, Card.due > now), Card.due), else_=None)),
            UTCDateTime(),
        ),
    ).where(Card.deleted_at.is_(None))


def counts_for(
    session: Session, deck_ids: Iterable[int], timing: Timing, prefs: UserSettings
) -> dict[int, DeckCounts]:
    ids = list(deck_ids)
    if not ids:
        return {}
    allowance = new_allowance(session, timing, prefs)
    rows = session.execute(
        _counts_query(timing).where(Card.deck_id.in_(ids)).group_by(Card.deck_id)
    ).all()
    found: dict[int, DeckCounts] = {}
    for deck_id, total, new, learning, review_due, learning_due, mature, next_due in rows:
        found[deck_id] = DeckCounts(
            total=total,
            new=min(new, allowance),
            learning=learning,
            review_due=review_due,
            due_now=review_due + learning_due,
            mature=mature,
            next_due_at=next_due,
        )
    empty = DeckCounts(
        total=0, new=0, learning=0, review_due=0, due_now=0, mature=0, next_due_at=None
    )
    return {deck_id: found.get(deck_id, empty) for deck_id in ids}


def to_out(deck: Deck, counts: DeckCounts) -> DeckOut:
    return DeckOut(
        id=deck.id,
        name=deck.name,
        description=deck.description,
        color=deck.color,
        cover=deck.cover,
        topic=deck.topic,
        level=deck.level,
        library_key=deck.library_key,
        created_at=deck.created_at,
        updated_at=deck.updated_at,
        counts=counts,
    )


def get_deck(session: Session, deck_id: int) -> Deck:
    deck = session.get(Deck, deck_id)
    if deck is None:
        raise not_found("deck_not_found", "Deck", deck_id)
    return deck


def list_decks(session: Session, timing: Timing, prefs: UserSettings) -> list[DeckOut]:
    decks = session.scalars(select(Deck).order_by(Deck.created_at, Deck.id)).all()
    counts = counts_for(session, [deck.id for deck in decks], timing, prefs)
    return [to_out(deck, counts[deck.id]) for deck in decks]


def deck_out(session: Session, deck: Deck, timing: Timing, prefs: UserSettings) -> DeckOut:
    return to_out(deck, counts_for(session, [deck.id], timing, prefs)[deck.id])


def create_deck(session: Session, data: DeckCreate, now: datetime) -> Deck:
    deck = Deck(**data.model_dump(), created_at=now, updated_at=now)
    session.add(deck)
    session.commit()
    return deck


def update_deck(session: Session, deck_id: int, data: DeckUpdate, now: datetime) -> Deck:
    deck = get_deck(session, deck_id)
    nullable = {"description", "topic", "level"}
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is None and field not in nullable:
            continue  # name, color and cover cannot be cleared
        setattr(deck, field, value)
    deck.updated_at = now
    session.commit()
    return deck


def delete_deck(session: Session, deck_id: int) -> None:
    deck = get_deck(session, deck_id)
    session.delete(deck)  # cards and their logs go with it (ON DELETE CASCADE)
    session.commit()
