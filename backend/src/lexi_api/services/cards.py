"""Card CRUD, duplicate detection and listing."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from sqlalchemy import case, delete, func, select, update
from sqlalchemy.orm import Session

from ..errors import not_found
from ..models import Card, Deck, ReviewLog
from ..schemas import CardCreate, CardDraft, CardOut, CardPage, CardUpdate
from .scheduler import Schedule

SortKey = Literal["next_review", "newest", "alphabetical"]


def normalize_front(text: str) -> str:
    """The key used to decide whether two fronts are the same card."""
    return " ".join(text.casefold().split())


def to_out(card: Card) -> CardOut:
    return CardOut(
        id=card.id,
        deck_id=card.deck_id,
        front=card.front,
        back=card.back,
        example=card.example,
        phonetic=card.phonetic,
        notes=card.notes,
        audio_url=card.audio_url,
        state=card.card_state,
        due=card.due,
        last_review=card.last_review,
        reps=card.reps,
        lapses=card.lapses,
        stability=card.stability,
        difficulty=card.difficulty,
        created_at=card.created_at,
        updated_at=card.updated_at,
    )


def require_deck(session: Session, deck_id: int) -> Deck:
    deck = session.get(Deck, deck_id)
    if deck is None:
        raise not_found("deck_not_found", "Deck", deck_id)
    return deck


def get_card(session: Session, card_id: int, *, include_deleted: bool = False) -> Card:
    card = session.get(Card, card_id)
    if card is None or (card.deleted_at is not None and not include_deleted):
        raise not_found("card_not_found", "Card", card_id)
    return card


def existing_fronts(session: Session, deck_id: int) -> dict[str, int]:
    """Normalised fronts of the live cards in a deck, mapped to a card id."""
    rows = session.execute(
        select(Card.id, Card.front)
        .where(Card.deck_id == deck_id, Card.deleted_at.is_(None))
        .order_by(Card.id.desc())
    )
    return {normalize_front(front): card_id for card_id, front in rows}


def _new_card(deck_id: int, draft: CardDraft, now: datetime) -> Card:
    card = Card(
        deck_id=deck_id,
        front=draft.front,
        back=draft.back,
        example=draft.example,
        phonetic=draft.phonetic,
        notes=draft.notes,
        audio_url=draft.audio_url,
        created_at=now,
        updated_at=now,
    )
    Schedule.fresh(now).apply_to(card)
    return card


def create_card(session: Session, data: CardCreate, now: datetime) -> Card:
    require_deck(session, data.deck_id)
    card = _new_card(data.deck_id, data, now)
    session.add(card)
    session.commit()
    return card


def create_cards(
    session: Session, deck_id: int, drafts: list[CardDraft], now: datetime
) -> list[Card]:
    """Insert many cards in one transaction, keeping the given order."""
    require_deck(session, deck_id)
    cards = [_new_card(deck_id, draft, now) for draft in drafts]
    session.add_all(cards)
    session.commit()
    return cards


def check_duplicate(session: Session, deck_id: int, front: str) -> int | None:
    return existing_fronts(session, deck_id).get(normalize_front(front))


def update_card(session: Session, card_id: int, data: CardUpdate, now: datetime) -> Card:
    card = get_card(session, card_id)
    changes = data.model_dump(exclude_unset=True)
    nullable = {"example", "phonetic", "notes", "audio_url"}
    for field, value in changes.items():
        if value is None and field not in nullable:
            continue  # front, back and deck_id cannot be cleared
        if field == "deck_id":
            require_deck(session, value)
        setattr(card, field, value)
    card.updated_at = now
    session.commit()
    return card


def delete_card(session: Session, card_id: int, now: datetime) -> None:
    card = get_card(session, card_id)
    card.deleted_at = now
    session.commit()


def restore_card(session: Session, card_id: int) -> Card:
    card = get_card(session, card_id, include_deleted=True)
    card.deleted_at = None
    session.commit()
    return card


def reset_card(session: Session, card_id: int, now: datetime) -> Card:
    card = get_card(session, card_id)
    Schedule.fresh(now).apply_to(card)
    card.updated_at = now
    session.commit()
    return card


def list_cards(
    session: Session,
    deck_id: int,
    *,
    q: str | None,
    sort: SortKey,
    offset: int,
    limit: int,
) -> CardPage:
    require_deck(session, deck_id)
    where = [Card.deck_id == deck_id, Card.deleted_at.is_(None)]
    if q and q.strip():
        needle = q.strip().casefold().replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
        pattern = f"%{needle}%"
        where.append(
            func.pycasefold(Card.front).like(pattern, escape="\\")
            | func.pycasefold(Card.back).like(pattern, escape="\\")
            | func.pycasefold(Card.example).like(pattern, escape="\\")
        )
    order = {
        # Studied cards by due date, new cards last.
        "next_review": (case((Card.reps == 0, 1), else_=0), Card.due, Card.id),
        "newest": (Card.created_at.desc(), Card.id.desc()),
        "alphabetical": (func.pycasefold(Card.front), Card.id),
    }[sort]
    total = session.scalar(select(func.count()).select_from(Card).where(*where)) or 0
    rows = session.scalars(
        select(Card).where(*where).order_by(*order).offset(offset).limit(limit)
    ).all()
    return CardPage(items=[to_out(card) for card in rows], total=total, offset=offset, limit=limit)


def recent_fronts(session: Session, deck_id: int, limit: int) -> list[str]:
    """Fronts of the newest live cards, as written (for the AI prompt)."""
    return list(
        session.scalars(
            select(Card.front)
            .where(Card.deck_id == deck_id, Card.deleted_at.is_(None))
            .order_by(Card.id.desc())
            .limit(limit)
        )
    )


def reset_all_progress(session: Session, now: datetime) -> None:
    """Every card goes back to new and the whole review history is deleted."""
    session.execute(delete(ReviewLog))
    fresh = Schedule.fresh(now)
    session.execute(
        update(Card).values(
            state=fresh.state,
            step=fresh.step,
            stability=None,
            difficulty=None,
            due=now,
            last_review=None,
            reps=0,
            lapses=0,
        )
    )
    session.commit()
