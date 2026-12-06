from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Response, UploadFile
from fastapi.responses import PlainTextResponse

from ..deps import ClockDep, PrefsDep, SessionDep, TimingDep
from ..errors import error_responses
from ..schemas import CardPage, DeckCreate, DeckOut, DeckUpdate, ImportResult
from ..services import cards as cards_service
from ..services import csv_io, decks
from ..services.cards import SortKey

router = APIRouter(prefix="/decks", tags=["decks"])


@router.get("")
def list_decks(session: SessionDep, timing: TimingDep, prefs: PrefsDep) -> list[DeckOut]:
    return decks.list_decks(session, timing, prefs)


@router.post("", status_code=201)
def create_deck(
    data: DeckCreate, session: SessionDep, timing: TimingDep, prefs: PrefsDep
) -> DeckOut:
    deck = decks.create_deck(session, data, timing.now)
    return decks.deck_out(session, deck, timing, prefs)


@router.get("/{deck_id}", responses=error_responses(404))
def get_deck(deck_id: int, session: SessionDep, timing: TimingDep, prefs: PrefsDep) -> DeckOut:
    return decks.deck_out(session, decks.get_deck(session, deck_id), timing, prefs)


@router.patch("/{deck_id}", responses=error_responses(404))
def update_deck(
    deck_id: int, data: DeckUpdate, session: SessionDep, timing: TimingDep, prefs: PrefsDep
) -> DeckOut:
    deck = decks.update_deck(session, deck_id, data, timing.now)
    return decks.deck_out(session, deck, timing, prefs)


@router.delete("/{deck_id}", status_code=204, responses=error_responses(404))
def delete_deck(deck_id: int, session: SessionDep) -> Response:
    decks.delete_deck(session, deck_id)
    return Response(status_code=204)


@router.get("/{deck_id}/cards", responses=error_responses(404))
def list_deck_cards(
    deck_id: int,
    session: SessionDep,
    q: str | None = None,
    sort: SortKey = "next_review",
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> CardPage:
    return cards_service.list_cards(session, deck_id, q=q, sort=sort, offset=offset, limit=limit)


@router.post("/{deck_id}/import", responses=error_responses(400, 404, 413))
async def import_cards(
    deck_id: int, file: UploadFile, session: SessionDep, clock: ClockDep
) -> ImportResult:
    raw = await file.read(csv_io.MAX_UPLOAD_BYTES + 1)
    return csv_io.import_csv(session, deck_id, raw, clock.now())


@router.get("/{deck_id}/export", response_class=PlainTextResponse, responses=error_responses(404))
def export_cards(deck_id: int, session: SessionDep) -> Response:
    deck = decks.get_deck(session, deck_id)
    body = csv_io.export_csv(session, deck_id)
    return Response(
        content=b"\xef\xbb\xbf" + body.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{csv_io.filename_for(deck.name)}"'},
    )
