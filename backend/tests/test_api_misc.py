# ruff: noqa: RUF001
from __future__ import annotations

from collections.abc import Callable, Iterator
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from lexi_api.clock import FixedClock
from lexi_api.config import Settings
from lexi_api.deps import get_card_generator, get_http_client
from lexi_api.enums import Level
from lexi_api.errors import AppError
from lexi_api.main import create_app
from lexi_api.services.ai import CardGenerator, GeneratedCardPayload, GeneratedCards
from tests.conftest import create_card_via_api, create_deck_via_api

# --- library ------------------------------------------------------------------------------------


def test_library_listing_and_install(client: TestClient) -> None:
    listing = client.get("/api/library").json()
    assert len(listing) == 6
    first = listing[0]
    assert (first["key"], first["topic"], first["level"], first["name"]) == (
        "work-basic",
        "work",
        "basic",
        "work basic",
    )
    assert (first["installed"], first["installed_deck_id"], first["card_count"]) == (
        False,
        None,
        12,
    )
    assert len(first["sample"]) == 3
    assert client.get("/api/library", params={"lang": "pt-BR"}).json()[0]["name"] == "work basic pt"
    assert client.get("/api/library", params={"lang": "fr"}).status_code == 422

    installed = client.post("/api/library/work-basic/install", params={"lang": "pt-BR"})
    assert installed.status_code == 201
    deck = installed.json()
    assert (deck["name"], deck["topic"], deck["level"], deck["library_key"]) == (
        "work basic pt",
        "work",
        "basic",
        "work-basic",
    )
    assert (deck["color"], deck["cover"]) == ("sky", "work")
    assert deck["counts"]["total"] == 12
    assert client.get("/api/library").json()[0]["installed_deck_id"] == deck["id"]

    conflict = client.post("/api/library/work-basic/install")
    assert conflict.status_code == 409
    assert conflict.json()["detail"]["code"] == "already_installed"
    assert conflict.json()["detail"]["deck_id"] == deck["id"]

    client.delete(f"/api/decks/{deck['id']}")  # deleting frees the key again
    assert client.post("/api/library/work-basic/install").status_code == 201
    assert client.post("/api/library/nope/install").status_code == 404


# --- settings -----------------------------------------------------------------------------------


def test_settings_roundtrip_and_validation(client: TestClient) -> None:
    assert client.get("/api/settings").json()["daily_goal"] == 30
    patched = client.patch(
        "/api/settings",
        json={
            "daily_goal": 50,
            "theme": "dark",
            "language": "pt-BR",
            "desired_retention": 0.93,
            "tts_rate": 0.8,
        },
    ).json()
    assert (patched["daily_goal"], patched["theme"], patched["language"]) == (50, "dark", "pt-BR")
    assert client.get("/api/settings").json() == patched
    for bad in (
        {"daily_goal": 0},
        {"daily_goal": 501},
        {"new_cards_per_day": 201},
        {"desired_retention": 0.5},
        {"tts_rate": 2},
        {"theme": "neon"},
        {"ai_model": ""},
    ):
        assert client.patch("/api/settings", json=bad).status_code == 422, bad


def test_the_api_key_is_never_returned(client: TestClient) -> None:
    key = "sk-ant-api03-VERYSECRET-wxyz"
    response = client.patch(
        "/api/settings", json={"ai_api_key": key, "ai_model": "claude-sonnet-5-5"}
    )
    assert response.json()["ai"] == {
        "model": "claude-sonnet-5-5",
        "has_api_key": True,
        "api_key_hint": "…wxyz",
    }
    for path in ("/api/settings", "/api/export"):
        assert "VERYSECRET" not in client.get(path).text
    assert "VERYSECRET" not in response.text
    cleared = client.patch("/api/settings", json={"ai_api_key": None}).json()
    assert cleared["ai"]["has_api_key"] is False
    assert cleared["ai"]["model"] == "claude-sonnet-5-5"


def test_reset_progress(client: TestClient, clock: FixedClock) -> None:
    deck = create_deck_via_api(client)
    card = create_card_via_api(client, deck["id"])
    client.post("/api/study/review", json={"card_id": card["id"], "rating": 3})
    assert client.post("/api/settings/reset-progress").status_code == 204
    assert client.get(f"/api/cards/{card['id']}").json()["state"] == "new"
    assert client.get("/api/stats/overview").json()["today"]["reviews"] == 0
    assert client.post("/api/study/undo").status_code == 409  # the history is gone


# --- lookup -------------------------------------------------------------------------------------

ENTRY = [
    {
        "word": "bring",
        "phonetics": [{"text": "/brɪŋ/", "audio": "https://example.test/bring.mp3"}],
        "meanings": [
            {
                "partOfSpeech": "verb",
                "definitions": [{"definition": "to carry", "example": "Bring it."}],
            }
        ],
    }
]


@pytest.fixture
def lookup_client(settings: Settings, clock: FixedClock) -> Iterator[Callable[..., TestClient]]:
    clients: list[TestClient] = []

    def build(handler: Callable[[httpx.Request], httpx.Response]) -> TestClient:
        app = create_app(settings, clock=clock)
        app.dependency_overrides[get_http_client] = lambda: httpx.AsyncClient(
            transport=httpx.MockTransport(handler)
        )
        test_client = TestClient(app)
        test_client.__enter__()
        clients.append(test_client)
        return test_client

    yield build
    for test_client in clients:
        test_client.__exit__(None, None, None)


def test_lookup_endpoint(lookup_client: Callable[..., TestClient]) -> None:
    def handle(request: httpx.Request) -> httpx.Response:
        if request.url.host == "api.dictionaryapi.dev":
            return httpx.Response(200, json=ENTRY)
        return httpx.Response(
            200, json={"responseStatus": 200, "responseData": {"translatedText": "trazer"}}
        )

    result = lookup_client(handle).get("/api/lookup", params={"word": "bring"})
    assert result.status_code == 200
    assert result.json() == {
        "word": "bring",
        "phonetic": "/brɪŋ/",
        "audio_url": "https://example.test/bring.mp3",
        "meanings": [
            {
                "part_of_speech": "verb",
                "definitions": [{"definition": "to carry", "example": "Bring it."}],
            }
        ],
        "translation": "trazer",
        "source": "dictionaryapi.dev",
    }


@pytest.mark.parametrize(
    ("outcome", "status", "code"),
    [
        (httpx.Response(404, json={}), 404, "not_found"),
        (httpx.ConnectError("offline"), 503, "offline"),
        (httpx.Response(500), 502, "upstream_error"),
    ],
)
def test_lookup_errors(
    lookup_client: Callable[..., TestClient],
    outcome: httpx.Response | Exception,
    status: int,
    code: str,
) -> None:
    def handle(request: httpx.Request) -> httpx.Response:
        if request.url.host != "api.dictionaryapi.dev":
            return httpx.Response(
                200, json={"responseStatus": 200, "responseData": {"translatedText": "x"}}
            )
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    response = lookup_client(handle).get("/api/lookup", params={"word": "zzz"})
    assert (response.status_code, response.json()["detail"]["code"]) == (status, code)


def test_lookup_validates_the_word(client: TestClient) -> None:
    assert client.get("/api/lookup").status_code == 422
    assert client.get("/api/lookup", params={"word": ""}).status_code == 422
    assert client.get("/api/lookup", params={"word": "x" * 101}).status_code == 422


# --- AI -----------------------------------------------------------------------------------------


class FakeGenerator:
    def __init__(self, fronts: list[str] | AppError, *, test_error: AppError | None = None) -> None:
        self.fronts = fronts
        self.test_error = test_error
        self.calls: list[tuple[str, int, Level, list[str]]] = []

    async def generate(
        self, text: str, count: int, level: Level, existing_fronts: list[str]
    ) -> GeneratedCards:
        self.calls.append((text, count, level, existing_fronts))
        if isinstance(self.fronts, AppError):
            raise self.fronts
        cards = [
            GeneratedCardPayload(front=f, back=f"{f} pt", example=f"Use {f}.", phonetic="/x/")
            for f in self.fronts
        ]
        return GeneratedCards(cards=cards, model="fake-model")

    async def test(self) -> None:
        if self.test_error:
            raise self.test_error


@pytest.fixture
def with_generator(
    settings: Settings, clock: FixedClock
) -> Iterator[Callable[[CardGenerator], TestClient]]:
    clients: list[TestClient] = []

    def build(generator: CardGenerator) -> TestClient:
        app = create_app(settings, clock=clock)
        app.dependency_overrides[get_card_generator] = lambda: generator
        test_client = TestClient(app)
        test_client.__enter__()
        clients.append(test_client)
        return test_client

    yield build
    for test_client in clients:
        test_client.__exit__(None, None, None)


def test_generate_marks_duplicates_and_sends_existing_fronts(
    with_generator: Callable[[CardGenerator], TestClient],
) -> None:
    fake = FakeGenerator(["bring up", "give up", "look up"])
    client = with_generator(fake)
    deck = create_deck_via_api(client)
    create_card_via_api(client, deck["id"], "Bring Up")
    response = client.post(
        "/api/ai/generate",
        json={"text": "phrasal verbs", "deck_id": deck["id"], "count": 5, "level": "advanced"},
    )
    assert response.status_code == 200
    body = response.json()
    assert (body["requested"], body["model"]) == (5, "fake-model")
    assert [(c["front"], c["duplicate"]) for c in body["cards"]] == [
        ("bring up", True),
        ("give up", False),
        ("look up", False),
    ]
    assert fake.calls == [("phrasal verbs", 5, Level.ADVANCED, ["Bring Up"])]


@pytest.mark.parametrize(
    "body",
    [
        {"text": "", "count": 10},
        {"text": "x" * 10_001, "count": 10},
        {"text": "ok", "count": 4},
        {"text": "ok", "count": 31},
        {"text": "ok", "count": 10, "level": "expert"},
    ],
)
def test_generate_validation(
    with_generator: Callable[[CardGenerator], TestClient], body: dict[str, Any]
) -> None:
    client = with_generator(FakeGenerator([]))
    deck = create_deck_via_api(client)
    payload = {"deck_id": deck["id"], "level": "basic", **body}
    assert client.post("/api/ai/generate", json=payload).status_code == 422


def test_generate_default_count_and_missing_deck(
    with_generator: Callable[[CardGenerator], TestClient],
) -> None:
    fake = FakeGenerator(["a"])
    client = with_generator(fake)
    deck = create_deck_via_api(client)
    client.post("/api/ai/generate", json={"text": "x", "deck_id": deck["id"], "level": "basic"})
    assert fake.calls[0][1] == 15
    missing = client.post("/api/ai/generate", json={"text": "x", "deck_id": 99, "level": "basic"})
    assert (missing.status_code, missing.json()["detail"]["code"]) == (404, "deck_not_found")


@pytest.mark.parametrize(
    ("error", "status"),
    [
        (AppError(401, "invalid_api_key", "rejected"), 401),
        (AppError(503, "busy", "busy"), 503),
        (AppError(503, "offline", "offline"), 503),
        (AppError(402, "billing", "billing"), 402),
        (AppError(502, "bad_output", "bad"), 502),
    ],
)
def test_generate_surfaces_adapter_errors(
    with_generator: Callable[[CardGenerator], TestClient], error: AppError, status: int
) -> None:
    client = with_generator(FakeGenerator(error))
    deck = create_deck_via_api(client)
    response = client.post(
        "/api/ai/generate", json={"text": "x", "deck_id": deck["id"], "level": "basic"}
    )
    assert (response.status_code, response.json()["detail"]["code"]) == (status, error.code)


def test_generate_without_a_key_is_a_clear_400(client: TestClient) -> None:
    deck = create_deck_via_api(client)
    response = client.post(
        "/api/ai/generate", json={"text": "x", "deck_id": deck["id"], "level": "basic"}
    )
    assert (response.status_code, response.json()["detail"]["code"]) == (400, "no_api_key")


def test_ai_connection_test(
    client: TestClient, with_generator: Callable[[CardGenerator], TestClient]
) -> None:
    assert with_generator(FakeGenerator([])).post("/api/settings/ai/test").json() == {
        "ok": True,
        "code": "ok",
        "message": "Claude answered. The key works.",
    }
    rejected = FakeGenerator(
        [], test_error=AppError(401, "invalid_api_key", "Claude rejected the API key.")
    )
    assert with_generator(rejected).post("/api/settings/ai/test").json() == {
        "ok": False,
        "code": "invalid_api_key",
        "message": "Claude rejected the API key.",
    }
    no_key = client.post("/api/settings/ai/test")
    assert (no_key.status_code, no_key.json()["ok"], no_key.json()["code"]) == (
        200,
        False,
        "no_api_key",
    )


# --- export everything --------------------------------------------------------------------------


def test_export_everything(client: TestClient, clock: FixedClock) -> None:
    deck = create_deck_via_api(client, "Backed up")
    keep = create_card_via_api(client, deck["id"], "keep")
    gone = create_card_via_api(client, deck["id"], "gone")
    client.delete(f"/api/cards/{gone['id']}")
    client.post("/api/study/review", json={"card_id": keep["id"], "rating": 3, "duration_ms": 900})
    client.patch("/api/settings", json={"ai_api_key": "sk-ant-secret-1234", "theme": "dark"})

    response = client.get("/api/export")
    assert response.status_code == 200
    assert (
        response.headers["content-disposition"]
        == 'attachment; filename="lexi-backup-20260310.json"'
    )
    data = response.json()
    assert data["version"] == 1
    assert data["exported_at"] == "2026-03-10T12:00:00Z"
    assert data["settings"]["theme"] == "dark"
    assert "ai_api_key" not in data["settings"]
    assert "sk-ant-secret" not in response.text
    assert [c["front"] for c in data["decks"][0]["cards"]] == ["keep"]
    assert data["decks"][0]["name"] == "Backed up"
    assert data["review_logs"] == [
        {
            "id": 1,
            "card_id": keep["id"],
            "rating": 3,
            "reviewed_at": "2026-03-10T12:00:00Z",
            "duration_ms": 900,
            "was_new": True,
            "state_before": 1,
        }
    ]
