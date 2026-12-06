"""Injectable clock and study-day helpers.

A *study day* starts at ``day_start_hour`` (04:00 by default) local time, so a late-night
session still counts for the day that is ending, like Anki.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta, tzinfo
from typing import Protocol
from zoneinfo import ZoneInfo


class Clock(Protocol):
    def now(self) -> datetime:
        """The current time as an aware UTC datetime."""
        ...


class SystemClock:
    def now(self) -> datetime:
        return datetime.now(UTC)


class FixedClock:
    """A clock that only moves when told to. Used by tests and the demo builder."""

    def __init__(self, moment: datetime) -> None:
        self._moment = self._check(moment)

    @staticmethod
    def _check(moment: datetime) -> datetime:
        if moment.tzinfo is None:
            raise ValueError("FixedClock needs an aware datetime")
        return moment.astimezone(UTC)

    def now(self) -> datetime:
        return self._moment

    def set(self, moment: datetime) -> None:
        self._moment = self._check(moment)

    def advance(self, **delta: float) -> datetime:
        self._moment += timedelta(**delta)
        return self._moment


@dataclass(frozen=True)
class StudyCalendar:
    """Maps instants to study days. ``zone`` None means the machine's local timezone."""

    zone: tzinfo | None = None
    day_start_hour: int = 4

    @classmethod
    def from_name(cls, name: str | None, day_start_hour: int = 4) -> StudyCalendar:
        return cls(ZoneInfo(name) if name else None, day_start_hour)

    def to_local(self, moment: datetime) -> datetime:
        return moment.astimezone(self.zone)

    def from_local(self, naive: datetime) -> datetime:
        """Naive wall-clock time in the calendar's zone to aware UTC."""
        local = naive.replace(tzinfo=self.zone) if self.zone else naive.astimezone()
        return local.astimezone(UTC)

    def study_day(self, moment: datetime) -> date:
        return (self.to_local(moment) - timedelta(hours=self.day_start_hour)).date()

    def day_start(self, day: date) -> datetime:
        """The UTC instant at which ``day`` starts."""
        return self.from_local(datetime.combine(day, time(self.day_start_hour)))

    def day_end(self, day: date) -> datetime:
        return self.day_start(day + timedelta(days=1))


@dataclass(frozen=True)
class Timing:
    """Everything time-related one request needs, frozen at the start of the request."""

    now: datetime
    calendar: StudyCalendar
    learn_ahead: timedelta = timedelta(minutes=20)

    @property
    def today(self) -> date:
        return self.calendar.study_day(self.now)

    @property
    def day_start(self) -> datetime:
        return self.calendar.day_start(self.today)

    @property
    def day_end(self) -> datetime:
        return self.calendar.day_end(self.today)
