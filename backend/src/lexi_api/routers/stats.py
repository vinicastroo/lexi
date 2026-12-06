from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Query

from ..deps import PrefsDep, SessionDep, TimingDep
from ..schemas import ActivityDay, ForecastDay, HardCard, SessionSummary, StatsOverview
from ..services import stats

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/overview")
def overview(session: SessionDep, timing: TimingDep, prefs: PrefsDep) -> StatsOverview:
    return stats.overview(session, timing, prefs)


@router.get("/activity")
def activity(
    session: SessionDep, timing: TimingDep, days: Annotated[int, Query(ge=1, le=800)] = 84
) -> list[ActivityDay]:
    return stats.activity(session, timing, days)


@router.get("/forecast")
def forecast(
    session: SessionDep, timing: TimingDep, days: Annotated[int, Query(ge=1, le=365)] = 14
) -> list[ForecastDay]:
    return stats.forecast(session, timing, days)


@router.get("/hardest")
def hardest(session: SessionDep, limit: Annotated[int, Query(ge=1, le=100)] = 5) -> list[HardCard]:
    return stats.hardest(session, limit)


@router.get("/session")
def session_summary(
    session: SessionDep, since: datetime, deck_id: int | None = None
) -> SessionSummary:
    """Summary of the answers given since ``since`` (a naive timestamp is read as UTC)."""
    moment = since if since.tzinfo else since.replace(tzinfo=UTC)
    return stats.session_summary(session, moment, deck_id)
