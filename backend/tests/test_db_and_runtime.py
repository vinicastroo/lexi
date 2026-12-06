from __future__ import annotations

import io
import os
import sqlite3
import threading
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from lexi_api import __main__ as entry
from lexi_api.config import Settings
from lexi_api.db import make_engine, make_session_factory, run_migrations
from lexi_api.models import Base, Card, Deck, UTCDateTime


@pytest.fixture
def db_url(tmp_path: Path) -> str:
    return Settings(data_dir=tmp_path).db_url


def test_migrations_create_exactly_the_model_schema(db_url: str, tmp_path: Path) -> None:
    run_migrations(db_url)
    engine = make_engine(db_url)
    with engine.connect() as connection:
        diff = compare_metadata(MigrationContext.configure(connection), Base.metadata)
    assert diff == [], f"models and migration 0001 disagree: {diff}"
    assert set(inspect(engine).get_table_names()) >= {
        "decks",
        "cards",
        "review_logs",
        "app_settings",
    }
    engine.dispose()


def test_migrations_are_idempotent_and_keep_data(db_url: str) -> None:
    run_migrations(db_url)
    engine = make_engine(db_url)
    with make_session_factory(engine)() as session:
        session.add(Deck(name="kept", color="sky", cover="work"))  # type: ignore[arg-type]
        session.commit()
    run_migrations(db_url)  # a second start of the app
    with make_session_factory(engine)() as session:
        assert session.query(Deck).one().name == "kept"
    engine.dispose()


def test_connection_pragmas(db_url: str) -> None:
    run_migrations(db_url)
    engine = make_engine(db_url)
    with engine.connect() as connection:
        assert connection.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert connection.execute(text("PRAGMA journal_mode")).scalar() == "wal"
        assert connection.execute(text("select pycasefold('AÇÃO')")).scalar() == "ação"
        assert connection.execute(text("select pycasefold(NULL)")).scalar() is None
    engine.dispose()


def test_foreign_keys_are_enforced(db_url: str) -> None:
    run_migrations(db_url)
    engine = make_engine(db_url)
    with make_session_factory(engine)() as session:
        session.add(Card(deck_id=999, front="a", back="b", due=datetime.now(UTC)))
        with pytest.raises(Exception, match="FOREIGN KEY"):
            session.commit()
    engine.dispose()


def test_datetimes_round_trip_as_aware_utc(db_url: str) -> None:
    run_migrations(db_url)
    engine = make_engine(db_url)
    moment = datetime(2026, 3, 10, 12, 30, 15, 123456, tzinfo=UTC)
    with make_session_factory(engine)() as session:
        session.add(Deck(name="d", color="sky", cover="work", created_at=moment, updated_at=moment))  # type: ignore[arg-type]
        session.commit()
        assert session.query(Deck).one().created_at == moment
    with closing(sqlite3.connect(db_url.removeprefix("sqlite:///"))) as raw_connection:
        raw = raw_connection.execute("select created_at from decks").fetchone()
    assert raw[0] == "2026-03-10 12:30:15.123456"  # stored as naive UTC
    engine.dispose()


def test_naive_datetimes_are_refused() -> None:
    with pytest.raises(ValueError, match="aware"):
        UTCDateTime().process_bind_param(datetime(2026, 1, 1), None)  # type: ignore[arg-type]
    assert UTCDateTime().process_bind_param(None, None) is None  # type: ignore[arg-type]
    assert UTCDateTime().process_result_value(None, None) is None  # type: ignore[arg-type]


def test_lifespan_creates_the_data_directory_and_the_database(tmp_path: Path) -> None:
    from fastapi.testclient import TestClient

    from lexi_api.main import create_app

    settings = Settings(data_dir=tmp_path / "nested" / "data")
    with TestClient(create_app(settings)) as client:
        assert client.get("/api/decks").json() == []
    assert settings.db_path.exists()


# --- configuration --------------------------------------------------------------------------------


def test_settings_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in list(os.environ):
        if name.startswith("LEXI_"):
            monkeypatch.delenv(name)
    settings = Settings()
    assert (settings.host, settings.port, settings.api_token) == ("127.0.0.1", 8765, None)
    assert (settings.day_start_hour, settings.learn_ahead_minutes, settings.watch_stdin) == (
        4,
        20,
        False,
    )
    assert settings.data_dir == Path(".lexi-data")
    assert settings.db_path == Path(".lexi-data/lexi.db")
    assert settings.db_url.startswith("sqlite:////")
    assert settings.dictionary_url.endswith("/entries/en/")
    assert "http://localhost:5173" in settings.cors_origins


def test_settings_read_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LEXI_PORT", "9999")
    monkeypatch.setenv("LEXI_API_TOKEN", "  ")
    monkeypatch.setenv("LEXI_TIMEZONE", "")
    monkeypatch.setenv("LEXI_WATCH_STDIN", "1")
    monkeypatch.setenv("LEXI_DAY_START_HOUR", "5")
    settings = Settings()
    assert (settings.port, settings.api_token, settings.timezone) == (9999, None, None)
    assert (settings.watch_stdin, settings.day_start_hour) == (True, 5)


def test_invalid_day_start_hour(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LEXI_DAY_START_HOUR", "24")
    with pytest.raises(ValueError, match="day_start_hour"):
        Settings()


# --- entry point ----------------------------------------------------------------------------------


def test_stdin_watchdog_fires_when_the_stream_closes() -> None:
    closed = threading.Event()
    entry.watch_stdin(io.BytesIO(b"some data then EOF"), closed.set).join(timeout=2)
    assert closed.is_set()


def test_stdin_watchdog_survives_a_broken_stream() -> None:
    class Broken:
        def read(self, _size: int) -> bytes:
            raise ValueError("I/O operation on closed file")

    closed = threading.Event()
    entry.watch_stdin(Broken(), closed.set).join(timeout=2)
    assert closed.is_set()


def test_stdin_watchdog_waits_while_the_parent_is_alive() -> None:
    read_fd, write_fd = os.pipe()
    closed = threading.Event()
    with os.fdopen(read_fd, "rb", buffering=0) as stream:
        thread = entry.watch_stdin(stream, closed.set)
        os.write(write_fd, b"ping")
        assert not closed.wait(timeout=0.3)
        os.close(write_fd)
        thread.join(timeout=2)
    assert closed.is_set()


def test_session_dependency_closes_the_session(settings: Settings) -> None:
    from lexi_api.db import get_session
    from lexi_api.main import create_app

    app = create_app(settings)

    class FakeRequest:
        pass

    request = FakeRequest()
    request.app = app  # type: ignore[attr-defined]
    run_migrations(settings.db_url) if settings.data_dir.mkdir(
        parents=True, exist_ok=True
    ) is None else None
    generator = get_session(request)  # type: ignore[arg-type]
    session = next(generator)
    assert isinstance(session, Session)
    generator.close()


def test_openapi_cli_writes_sorted_json(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    from lexi_api import openapi

    target = tmp_path / "openapi.json"
    assert openapi.main([str(target)]) == 0
    text_ = target.read_text(encoding="utf-8")
    assert text_.endswith("}\n")
    assert '"openapi"' in text_
    assert openapi.main([]) == 2
    assert "usage" in capsys.readouterr().err


def test_demo_module_runs_as_a_script(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import runpy
    import sys

    monkeypatch.setenv("LEXI_LIBRARY_DIR", str(tmp_path / "none"))
    monkeypatch.setattr(sys, "argv", ["demo", "--data-dir", str(tmp_path / "d"), "--days", "5"])
    with pytest.raises(SystemExit) as exit_info:
        runpy.run_module("lexi_api.demo", run_name="__main__")
    assert exit_info.value.code == 0
