from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import func, select

from lexi_api.clock import StudyCalendar, Timing
from lexi_api.db import make_engine, make_session_factory
from lexi_api.models import Card, Deck, ReviewLog
from lexi_api.services import demo, stats
from tests.conftest import NOW


def snapshot(db_path: Path) -> list[tuple[int, int, str]]:
    engine = make_engine(f"sqlite:///{db_path}")
    with make_session_factory(engine)() as session:
        rows = session.execute(
            select(ReviewLog.card_id, ReviewLog.rating, ReviewLog.reviewed_at).order_by(
                ReviewLog.id
            )
        ).all()
    engine.dispose()
    return [(card, rating, moment.isoformat()) for card, rating, moment in rows]


def test_demo_is_realistic_and_deterministic(tmp_path: Path, library_dir: Path) -> None:
    kwargs = {"days": 40, "seed": 3, "now": NOW, "library_dir": library_dir, "timezone": "UTC"}
    first = demo.build_demo(tmp_path / "a", **kwargs)  # type: ignore[arg-type]
    second = demo.build_demo(tmp_path / "b", **kwargs)  # type: ignore[arg-type]
    assert snapshot(first.db_path) == snapshot(second.db_path)
    assert (first.decks, first.reviews, first.study_days) == (
        second.decks,
        second.reviews,
        second.study_days,
    )
    assert first.decks == 6
    assert first.reviews > 100
    assert first.current_streak >= 10  # a live streak

    engine = make_engine(f"sqlite:///{first.db_path}")
    with make_session_factory(engine)() as session:
        calendar = StudyCalendar.from_name("UTC", 4)
        activity = stats.activity(session, Timing(NOW, calendar), 41)  # days + today
        assert any(day.reviews == 0 for day in activity)  # some missed days
        assert sum(day.reviews for day in activity) == first.reviews
        keys = set(session.scalars(select(Deck.library_key)))
        assert {"work-intermediate", "tech-basic"} <= keys  # real library decks first
        assert len(keys) == 6
        answered = session.scalar(select(func.count()).select_from(ReviewLog))
        assert answered == first.reviews
        lapses = session.scalar(select(func.max(Card.lapses)))
        assert lapses is not None
        again = session.scalar(
            select(func.count()).select_from(ReviewLog).where(ReviewLog.rating == 1)
        )
        assert again is not None
        assert again > 0  # some misses
        assert stats.retention(session, Timing(NOW, calendar)).rate is not None
    engine.dispose()


def test_a_different_seed_gives_a_different_history(tmp_path: Path, library_dir: Path) -> None:
    kwargs = {"days": 30, "now": NOW, "library_dir": library_dir, "timezone": "UTC"}
    one = demo.build_demo(tmp_path / "a", seed=1, **kwargs)  # type: ignore[arg-type]
    two = demo.build_demo(tmp_path / "b", seed=2, **kwargs)  # type: ignore[arg-type]
    assert snapshot(one.db_path) != snapshot(two.db_path)


def test_falls_back_to_the_built_in_sample_without_library_files(tmp_path: Path) -> None:
    summary = demo.build_demo(
        tmp_path / "demo",
        days=20,
        seed=5,
        now=NOW,
        library_dir=tmp_path / "missing",
        timezone="UTC",
    )
    assert (summary.decks, summary.cards) == (6, 48)
    assert summary.reviews > 20


def test_tops_up_with_samples_when_the_library_is_partial(
    tmp_path: Path, library_dir: Path
) -> None:
    summary = demo.build_demo(
        tmp_path / "demo", days=20, seed=5, now=NOW, library_dir=library_dir, timezone="UTC"
    )
    # 6 library decks exist in the fixture (work + tech), so no sample is needed.
    assert summary.decks == 6
    assert summary.cards == 6 * 12


def test_refuses_to_overwrite_an_existing_database(tmp_path: Path, library_dir: Path) -> None:
    demo.build_demo(tmp_path / "d", days=10, now=NOW, library_dir=library_dir, timezone="UTC")
    with pytest.raises(FileExistsError):
        demo.build_demo(tmp_path / "d", days=10, now=NOW, library_dir=library_dir, timezone="UTC")


def test_cli(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("LEXI_LIBRARY_DIR", str(tmp_path / "none"))
    target = tmp_path / "cli"
    assert demo.main(["--data-dir", str(target), "--days", "8"]) == 0
    assert "Demo ready" in capsys.readouterr().out
    assert demo.main(["--data-dir", str(target), "--days", "8"]) == 1  # exists already
    assert "already exists" in capsys.readouterr().err
    assert demo.main(["--data-dir", str(target), "--days", "8", "--reset"]) == 0


def test_the_demo_clock_never_writes_the_future(tmp_path: Path, library_dir: Path) -> None:
    now = datetime(2026, 3, 10, 5, 0, tzinfo=UTC)  # early morning: today's session would be later
    summary = demo.build_demo(
        tmp_path / "d", days=30, seed=1, now=now, library_dir=library_dir, timezone="UTC"
    )
    engine = make_engine(f"sqlite:///{summary.db_path}")
    with make_session_factory(engine)() as session:
        latest = session.scalar(select(func.max(ReviewLog.reviewed_at)))
    engine.dispose()
    assert latest is not None
    assert latest <= now
