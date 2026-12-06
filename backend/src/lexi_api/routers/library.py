from __future__ import annotations

from fastapi import APIRouter

from ..deps import ClockDep, LibraryDep, PrefsDep, SessionDep, TimingDep
from ..errors import error_responses
from ..schemas import DeckOut, LibraryDeckOut, LibraryLang
from ..services import decks, library

router = APIRouter(prefix="/library", tags=["library"])


@router.get("")
def list_library(
    session: SessionDep, catalogue: LibraryDep, lang: LibraryLang = "en"
) -> list[LibraryDeckOut]:
    return library.list_library(session, catalogue, lang)


@router.post("/{key}/install", status_code=201, responses=error_responses(404, 409))
def install_deck(
    key: str,
    session: SessionDep,
    catalogue: LibraryDep,
    clock: ClockDep,
    timing: TimingDep,
    prefs: PrefsDep,
    lang: LibraryLang = "en",
) -> DeckOut:
    deck = library.install(session, catalogue, key, lang, clock.now())
    return decks.deck_out(session, deck, timing, prefs)
