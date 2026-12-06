"""Statistics: streak, today, retention, breakdown, activity, forecast, hardest, session."""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, timedelta

from sqlalchemy import Float, and_, case, cast, func, select
from sqlalchemy.orm import Session

from ..clock import Timing
from ..enums import Rating
from ..models import FSRS_REVIEW, Card, ReviewLog
from ..schemas import (
    ActivityDay,
    CardBreakdown,
    ForecastDay,
    HardCard,
    Retention,
    SessionSummary,
    StatsOverview,
    Streak,
    TodayStats,
)
from .decks import LEARNING_STATES, MATURE_STABILITY_DAYS
from .settings import UserSettings

RETENTION_WINDOW_DAYS = 30
RETENTION_MIN_SAMPLE = 10


def studied_days(session: Session, timing: Timing, since: datetime | None = None) -> Counter[date]:
    """Reviews per study day."""
    stmt = select(ReviewLog.reviewed_at)
    if since is not None:
        stmt = stmt.where(ReviewLog.reviewed_at >= since)
    days: Counter[date] = Counter()
    for moment in session.scalars(stmt):
        days[timing.calendar.study_day(moment)] += 1
    return days


def compute_streak(days: set[date], today: date) -> Streak:
    """Current run ends today, or yesterday while today is still empty."""
    studied_today = today in days
    cursor = today if studied_today else today - timedelta(days=1)
    current = 0
    while cursor in days:
        current += 1
        cursor -= timedelta(days=1)
    best = run = 0
    previous: date | None = None
    for day in sorted(days):
        run = run + 1 if previous is not None and day - previous == timedelta(days=1) else 1
        best = max(best, run)
        previous = day
    return Streak(
        current=current,
        best=max(best, current),
        studied_today=studied_today,
        at_risk=current > 0 and not studied_today,
    )


def streak(session: Session, timing: Timing) -> Streak:
    return compute_streak(set(studied_days(session, timing)), timing.today)


def today_stats(session: Session, timing: Timing, prefs: UserSettings) -> TodayStats:
    reviews, new_learned, again, time_ms = session.execute(
        select(
            func.count(ReviewLog.id),
            func.coalesce(func.sum(case((ReviewLog.was_new.is_(True), 1), else_=0)), 0),
            func.coalesce(func.sum(case((ReviewLog.rating == Rating.AGAIN, 1), else_=0)), 0),
            func.coalesce(func.sum(ReviewLog.duration_ms), 0),
        ).where(ReviewLog.reviewed_at >= timing.day_start, ReviewLog.reviewed_at < timing.day_end)
    ).one()
    return TodayStats(
        reviews=reviews,
        new_learned=new_learned,
        again=again,
        time_ms=time_ms,
        goal=prefs.daily_goal,
        goal_met=reviews >= prefs.daily_goal,
    )


def retention(session: Session, timing: Timing) -> Retention:
    """Share of answers that were not "Again", among reviews of cards in the review state."""
    since = timing.now - timedelta(days=RETENTION_WINDOW_DAYS)
    sample, remembered = session.execute(
        select(
            func.count(ReviewLog.id),
            func.coalesce(func.sum(case((ReviewLog.rating != Rating.AGAIN, 1), else_=0)), 0),
        ).where(ReviewLog.state_before == FSRS_REVIEW, ReviewLog.reviewed_at >= since)
    ).one()
    rate = remembered / sample if sample >= RETENTION_MIN_SAMPLE else None
    return Retention(rate=rate, sample=sample)


def card_breakdown(session: Session) -> CardBreakdown:
    live = Card.deleted_at.is_(None)

    def count(condition: object) -> int:
        return (
            session.scalar(select(func.count()).select_from(Card).where(live, condition))  # type: ignore[arg-type]
            or 0
        )

    reviewed_review = and_(Card.reps > 0, Card.state == FSRS_REVIEW)
    return CardBreakdown(
        total=count(True),
        new=count(Card.reps == 0),
        learning=count(and_(Card.reps > 0, Card.state.in_(LEARNING_STATES))),
        young=count(and_(reviewed_review, Card.stability < MATURE_STABILITY_DAYS)),
        mature=count(and_(reviewed_review, Card.stability >= MATURE_STABILITY_DAYS)),
    )


def overview(session: Session, timing: Timing, prefs: UserSettings) -> StatsOverview:
    return StatsOverview(
        streak=streak(session, timing),
        today=today_stats(session, timing, prefs),
        retention=retention(session, timing),
        cards=card_breakdown(session),
    )


def activity(session: Session, timing: Timing, days: int) -> list[ActivityDay]:
    first = timing.today - timedelta(days=days - 1)
    counts = studied_days(session, timing, since=timing.calendar.day_start(first))
    return [
        ActivityDay(date=day, reviews=counts.get(day, 0))
        for day in (first + timedelta(days=offset) for offset in range(days))
    ]


def forecast(session: Session, timing: Timing, days: int) -> list[ForecastDay]:
    """Reviewed cards due per study day. Day 0 also holds everything overdue."""
    horizon = timing.calendar.day_start(timing.today + timedelta(days=days))
    due_dates = session.scalars(
        select(Card.due).where(Card.deleted_at.is_(None), Card.reps > 0, Card.due < horizon)
    )
    counts: Counter[date] = Counter()
    for due in due_dates:
        counts[max(timing.calendar.study_day(due), timing.today)] += 1
    return [
        ForecastDay(date=day, due=counts.get(day, 0))
        for day in (timing.today + timedelta(days=offset) for offset in range(days))
    ]


def hardest(session: Session, limit: int) -> list[HardCard]:
    answers = (
        select(
            ReviewLog.card_id.label("card_id"),
            func.count(ReviewLog.id).label("total"),
            func.sum(case((ReviewLog.rating == Rating.AGAIN, 1), else_=0)).label("agains"),
        )
        .group_by(ReviewLog.card_id)
        .subquery()
    )
    rate = case((answers.c.total > 0, cast(answers.c.agains, Float) / answers.c.total), else_=0.0)
    rows = session.execute(
        select(Card, rate)
        .outerjoin(answers, answers.c.card_id == Card.id)
        .where(Card.deleted_at.is_(None), Card.lapses >= 1)
        .order_by(Card.lapses.desc(), rate.desc(), Card.id)
        .limit(limit)
    ).all()
    return [
        HardCard(
            id=card.id,
            deck_id=card.deck_id,
            front=card.front,
            back=card.back,
            lapses=card.lapses,
            again_rate=float(again_rate or 0.0),
        )
        for card, again_rate in rows
    ]


def session_summary(
    session: Session, since: datetime, deck_id: int | None = None
) -> SessionSummary:
    stmt = select(
        func.count(ReviewLog.id),
        func.coalesce(func.sum(case((ReviewLog.rating == Rating.AGAIN, 1), else_=0)), 0),
        func.coalesce(func.sum(case((ReviewLog.was_new.is_(True), 1), else_=0)), 0),
        func.coalesce(func.sum(ReviewLog.duration_ms), 0),
    ).where(ReviewLog.reviewed_at >= since)
    if deck_id is not None:
        stmt = stmt.join(Card, Card.id == ReviewLog.card_id).where(Card.deck_id == deck_id)
    reviews, again, new_learned, time_ms = session.execute(stmt).one()
    return SessionSummary(
        reviews=reviews,
        again=again,
        accuracy=(reviews - again) / reviews if reviews else None,
        new_learned=new_learned,
        time_ms=time_ms,
    )
