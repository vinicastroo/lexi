from __future__ import annotations

from fastapi import APIRouter, Response
from sqlalchemy import select

from ..deps import ClockDep, SessionDep
from ..models import Card, Deck, ReviewLog
from ..schemas import Backup, BackupDeck, BackupReviewLog, BackupSettings
from ..services import cards as cards_service
from ..services import settings as settings_service

router = APIRouter(tags=["export"])

BACKUP_VERSION = 1


@router.get("/export")
def export_everything(session: SessionDep, clock: ClockDep, response: Response) -> Backup:
    """A JSON backup of decks, cards, review history and settings (never the API key)."""
    now = clock.now()
    prefs = settings_service.load(session)
    cards_by_deck: dict[int, list[Card]] = {}
    for card in session.scalars(select(Card).where(Card.deleted_at.is_(None)).order_by(Card.id)):
        cards_by_deck.setdefault(card.deck_id, []).append(card)
    decks = [
        BackupDeck(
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
            cards=[cards_service.to_out(card) for card in cards_by_deck.get(deck.id, [])],
        )
        for deck in session.scalars(select(Deck).order_by(Deck.created_at, Deck.id))
    ]
    logs = [
        BackupReviewLog.model_validate(log, from_attributes=True)
        for log in session.scalars(select(ReviewLog).order_by(ReviewLog.id))
    ]
    response.headers["Content-Disposition"] = (
        f'attachment; filename="lexi-backup-{now:%Y%m%d}.json"'
    )
    return Backup(
        version=BACKUP_VERSION,
        exported_at=now,
        settings=BackupSettings(**prefs.model_dump(exclude={"ai_api_key"})),
        decks=decks,
        review_logs=logs,
    )
