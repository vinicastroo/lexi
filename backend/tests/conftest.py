# ruff: noqa: RUF001
from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from lexi_api.clock import FixedClock, StudyCalendar, Timing
from lexi_api.config import Settings
from lexi_api.db import make_engine, make_session_factory, run_migrations
from lexi_api.main import create_app


@pytest.fixture
def anyio_backend() -> str:
    """Async tests run on asyncio only (anyio's pytest plugin)."""
    return "asyncio"


NOW = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)  # a Tuesday, noon UTC


def library_payload(topic: str, cards_per_deck: int = 12) -> dict[str, Any]:
    """A valid library file for ``topic`` (3 decks, ``cards_per_deck`` cards each)."""
    decks = []
    for level in ("basic", "intermediate", "advanced"):
        decks.append(
            {
                "key": f"{topic}-{level}",
                "level": level,
                "name": {"en": f"{topic} {level}", "pt-BR": f"{topic} {level} pt"},
                "description": {
                    "en": f"English {topic} words for the {level} level.",
                    "pt-BR": f"Palavras de {topic} em inglês, nível {level}.",
                },
                "cards": [
                    {
                        "front": f"{topic} {level} {number}",
                        "back": f"{topic} {level} {number} em português",
                        "example": f"This is an example with {topic} {level} {number}.",
                        "phonetic": "/ˈmiːtɪŋ/" if number % 2 else None,
                        "notes": "Uma nota." if number == 0 else None,
                    }
                    for number in range(cards_per_deck)
                ],
            }
        )
    return {"topic": topic, "decks": decks}


@pytest.fixture
def library_dir(tmp_path: Path) -> Path:
    directory = tmp_path / "library"
    directory.mkdir()
    for topic in ("work", "tech"):
        (directory / f"{topic}.json").write_text(
            json.dumps(library_payload(topic)), encoding="utf-8"
        )
    return directory


@pytest.fixture
def clock() -> FixedClock:
    return FixedClock(NOW)


@pytest.fixture
def settings(tmp_path: Path, library_dir: Path) -> Settings:
    return Settings(
        env="test",
        data_dir=tmp_path / "data",
        library_dir=library_dir,
        timezone="UTC",
        api_token=None,
        cors_origins=["http://localhost:5173"],
    )


@pytest.fixture
def calendar() -> StudyCalendar:
    return StudyCalendar.from_name("UTC", 4)


@pytest.fixture
def timing(clock: FixedClock, calendar: StudyCalendar) -> Timing:
    return Timing(clock.now(), calendar)


def timing_at(moment: datetime, calendar: StudyCalendar) -> Timing:
    return Timing(moment, calendar)


@pytest.fixture
def session(settings: Settings) -> Iterator[Session]:
    """A migrated database in a temp directory, for service-level tests."""
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    run_migrations(settings.db_url)
    engine = make_engine(settings.db_url)
    db = make_session_factory(engine)()
    yield db
    db.close()
    engine.dispose()


@pytest.fixture
def client(settings: Settings, clock: FixedClock) -> Iterator[TestClient]:
    with TestClient(create_app(settings, clock=clock)) as test_client:
        yield test_client


def create_deck_via_api(client: TestClient, name: str = "My deck", **fields: Any) -> dict[str, Any]:
    body = {"name": name, "color": "sky", "cover": "work", **fields}
    response = client.post("/api/decks", json=body)
    assert response.status_code == 201, response.text
    result: dict[str, Any] = response.json()
    return result


def create_card_via_api(
    client: TestClient, deck_id: int, front: str = "bring up", **fields: Any
) -> dict[str, Any]:
    body = {"deck_id": deck_id, "front": front, "back": "mencionar", **fields}
    response = client.post("/api/cards", json=body)
    assert response.status_code == 201, response.text
    result: dict[str, Any] = response.json()
    return result
