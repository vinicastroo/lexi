from __future__ import annotations

import time
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest

from lexi_api.clock import FixedClock, StudyCalendar, SystemClock, Timing


def utc(*args: int) -> datetime:
    return datetime(*args, tzinfo=UTC)


def test_study_day_starts_at_four_in_the_morning() -> None:
    calendar = StudyCalendar.from_name("UTC", 4)
    assert calendar.study_day(utc(2026, 3, 10, 3, 59)) == date(2026, 3, 9)
    assert calendar.study_day(utc(2026, 3, 10, 4, 0)) == date(2026, 3, 10)
    assert calendar.study_day(utc(2026, 3, 10, 23, 59)) == date(2026, 3, 10)


def test_study_day_follows_the_configured_timezone() -> None:
    calendar = StudyCalendar.from_name("America/Sao_Paulo", 4)  # UTC-3, no DST in 2026
    assert calendar.study_day(utc(2026, 3, 10, 6, 59)) == date(2026, 3, 9)
    assert calendar.study_day(utc(2026, 3, 10, 7, 0)) == date(2026, 3, 10)
    assert calendar.day_start(date(2026, 3, 10)) == utc(2026, 3, 10, 7, 0)


def test_day_length_follows_daylight_saving_time() -> None:
    calendar = StudyCalendar.from_name("America/New_York", 4)
    spring_forward = date(2026, 3, 7)  # the study day that contains the 02:00 jump
    assert calendar.day_end(spring_forward) - calendar.day_start(spring_forward) == timedelta(
        hours=23
    )


def test_custom_day_start_hour() -> None:
    calendar = StudyCalendar.from_name("UTC", 0)
    assert calendar.study_day(utc(2026, 3, 10, 0, 0)) == date(2026, 3, 10)
    assert calendar.study_day(utc(2026, 3, 9, 23, 59)) == date(2026, 3, 9)


@pytest.fixture
def tokyo_local_time(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("TZ", "Asia/Tokyo")
    time.tzset()
    yield
    monkeypatch.undo()
    time.tzset()


@pytest.mark.usefixtures("tokyo_local_time")
def test_without_a_timezone_the_machine_local_one_is_used() -> None:
    calendar = StudyCalendar(None, 4)
    assert calendar.day_start(date(2026, 3, 10)) == utc(2026, 3, 9, 19, 0)  # 04:00 JST
    assert calendar.study_day(utc(2026, 3, 9, 18, 59)) == date(2026, 3, 9)
    assert calendar.study_day(utc(2026, 3, 9, 19, 0)) == date(2026, 3, 10)


def test_timing_exposes_today_and_its_bounds(calendar: StudyCalendar) -> None:
    timing = Timing(utc(2026, 3, 10, 12, 0), calendar)
    assert timing.today == date(2026, 3, 10)
    assert timing.day_start == utc(2026, 3, 10, 4, 0)
    assert timing.day_end == utc(2026, 3, 11, 4, 0)


def test_fixed_clock_moves_only_when_told() -> None:
    clock = FixedClock(utc(2026, 3, 10, 12))
    assert clock.now() == utc(2026, 3, 10, 12)
    assert clock.advance(hours=2) == utc(2026, 3, 10, 14)
    clock.set(datetime(2026, 1, 1, tzinfo=UTC))
    assert clock.now().year == 2026
    assert clock.now().month == 1


def test_fixed_clock_rejects_naive_datetimes() -> None:
    with pytest.raises(ValueError, match="aware"):
        FixedClock(datetime(2026, 3, 10, 12))


def test_system_clock_is_aware_utc() -> None:
    assert SystemClock().now().tzinfo is UTC
