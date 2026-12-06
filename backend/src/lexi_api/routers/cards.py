from __future__ import annotations

from fastapi import APIRouter, Response

from ..deps import ClockDep, SessionDep
from ..errors import error_responses
from ..schemas import (
    CardBulkCreate,
    CardCreate,
    CardOut,
    CardUpdate,
    DuplicateCheck,
)
from ..services import cards

router = APIRouter(prefix="/cards", tags=["cards"])


@router.post("", status_code=201, responses=error_responses(404))
def create_card(data: CardCreate, session: SessionDep, clock: ClockDep) -> CardOut:
    return cards.to_out(cards.create_card(session, data, clock.now()))


@router.post("/bulk", status_code=201, responses=error_responses(404))
def create_cards(data: CardBulkCreate, session: SessionDep, clock: ClockDep) -> list[CardOut]:
    created = cards.create_cards(session, data.deck_id, data.cards, clock.now())
    return [cards.to_out(card) for card in created]


# Declared before ``/{card_id}`` so "duplicate" is never read as an id.
@router.get("/duplicate")
def check_duplicate(deck_id: int, front: str, session: SessionDep) -> DuplicateCheck:
    card_id = cards.check_duplicate(session, deck_id, front)
    return DuplicateCheck(exists=card_id is not None, card_id=card_id)


@router.get("/{card_id}", responses=error_responses(404))
def get_card(card_id: int, session: SessionDep) -> CardOut:
    return cards.to_out(cards.get_card(session, card_id))


@router.patch("/{card_id}", responses=error_responses(404))
def update_card(card_id: int, data: CardUpdate, session: SessionDep, clock: ClockDep) -> CardOut:
    return cards.to_out(cards.update_card(session, card_id, data, clock.now()))


@router.delete("/{card_id}", status_code=204, responses=error_responses(404))
def delete_card(card_id: int, session: SessionDep, clock: ClockDep) -> Response:
    cards.delete_card(session, card_id, clock.now())
    return Response(status_code=204)


@router.post("/{card_id}/restore", responses=error_responses(404))
def restore_card(card_id: int, session: SessionDep) -> CardOut:
    return cards.to_out(cards.restore_card(session, card_id))


@router.post("/{card_id}/reset", responses=error_responses(404))
def reset_card(card_id: int, session: SessionDep, clock: ClockDep) -> CardOut:
    return cards.to_out(cards.reset_card(session, card_id, clock.now()))
