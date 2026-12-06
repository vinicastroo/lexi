from __future__ import annotations

from fastapi import APIRouter

from ..deps import PrefsDep, SessionDep, TimingDep
from ..errors import error_responses
from ..schemas import ReviewIn, ReviewOut, StudyNext, UndoOut
from ..services import study

router = APIRouter(prefix="/study", tags=["study"])


@router.get("/next", responses=error_responses(404))
def next_card(
    session: SessionDep, timing: TimingDep, prefs: PrefsDep, deck_id: int | None = None
) -> StudyNext:
    return study.next_card(session, timing, prefs, deck_id)


@router.post("/review", responses=error_responses(404))
def review_card(
    data: ReviewIn, session: SessionDep, timing: TimingDep, prefs: PrefsDep
) -> ReviewOut:
    return study.review(session, timing, prefs, data)


@router.post("/undo", responses=error_responses(409))
def undo_review(session: SessionDep, timing: TimingDep) -> UndoOut:
    return study.undo(session, timing)
