"""Small helpers that put rows straight into the database."""

from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from lexi_api.enums import CoverKey, DeckColor, Rating
from lexi_api.models import Card, Deck
from lexi_api.services.scheduler import Schedule


def make_deck(session: Session, now: datetime, name: str = "Deck", **fields: object) -> Deck:
    values: dict[str, object] = {"color": DeckColor.SKY, "cover": CoverKey.WORK}
    values.update(fields)
    deck = Deck(name=name, created_at=now, updated_at=now, **values)
    session.add(deck)
    session.commit()
    return deck


def make_card(
    session: Session,
    deck: Deck,
    now: datetime,
    front: str = "word",
    *,
    reps: int = 0,
    state: int = 1,
    due: datetime | None = None,
    stability: float | None = None,
    lapses: int = 0,
    created_at: datetime | None = None,
    **fields: object,
) -> Card:
    """A card with explicit scheduling columns (``reps=0`` means new)."""
    card = Card(
        deck_id=deck.id,
        front=front,
        back=f"back of {front}",
        created_at=created_at or now,
        updated_at=now,
        **fields,
    )
    Schedule(
        state=state,
        step=0 if state != 2 else None,
        stability=stability if reps else None,
        difficulty=5.0 if reps else None,
        due=due or now,
        last_review=now - timedelta(days=1) if reps else None,
        reps=reps,
        lapses=lapses,
    ).apply_to(card)
    session.add(card)
    session.commit()
    return card


def answer_all(rating: Rating, count: int) -> list[Rating]:
    return [rating] * count
